import { siteOrigin } from "@snicol/ui/site-title";
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  Payload,
} from "payload";

const timeoutMs = 2000;
const secretHeader = "x-revalidate-secret";
const publishedBeforeKey = "snicolProjectPublishedBefore";

type RevalidateEnv = {
  readonly PORTFOLIO_ORIGIN?: string;
  readonly REVALIDATE_SECRET?: string;
  readonly [key: string]: string | undefined;
};

type ProjectStatus = "draft" | "published";

type LiveStatus = (id: number) => Promise<ProjectStatus | undefined>;

type ReadRequest = NonNullable<Parameters<Payload["findByID"]>[0]["req"]>;

function logRevalidateError(detail: { readonly reason?: string; readonly status?: number }): void {
  console.error({ source: "revalidate-portfolio", ...detail });
}

function statusOf(doc: unknown): ProjectStatus | undefined {
  if (typeof doc !== "object" || doc === null || !("_status" in doc)) return undefined;
  const { _status } = doc;
  if (_status === "draft" || _status === "published") return _status;
  return undefined;
}

function idOf(doc: unknown): number | undefined {
  if (typeof doc !== "object" || doc === null || !("id" in doc)) return undefined;
  const { id } = doc;
  if (typeof id !== "number" || !Number.isInteger(id)) return undefined;
  return id;
}

export function portfolioRevalidateUrl(env: RevalidateEnv): string | undefined {
  const configured = env.PORTFOLIO_ORIGIN?.trim();
  const origin = configured && configured.length > 0 ? configured : siteOrigin;
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return undefined;
    return new URL("/portfolio/api/revalidate", url.origin).href;
  } catch {
    return undefined;
  }
}

export async function sendPortfolioRevalidate(env: RevalidateEnv, fetchImpl: typeof fetch): Promise<void> {
  const secret = env.REVALIDATE_SECRET?.trim();
  if (!secret) {
    logRevalidateError({ reason: "missing-secret" });
    return;
  }
  const url = portfolioRevalidateUrl(env);
  if (!url) {
    logRevalidateError({ reason: "bad-origin" });
    return;
  }
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      cache: "no-store",
      headers: { [secretHeader]: secret },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      logRevalidateError({ status: response.status });
    }
  } catch (error: unknown) {
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
  }
}

function publishedBeforeMap(context: { [key: string]: unknown }): Map<number, boolean> {
  const existing = context[publishedBeforeKey];
  if (existing instanceof Map) return existing;
  const created = new Map<number, boolean>();
  context[publishedBeforeKey] = created;
  return created;
}

function publishedBeforeChange(context: { readonly [key: string]: unknown }, id: number | undefined): boolean {
  if (id === undefined) return false;
  const remembered = context[publishedBeforeKey];
  if (!(remembered instanceof Map)) return false;
  return remembered.get(id) === true;
}

export async function notifyPortfolioOnProjectChange(args: {
  readonly doc: unknown;
  readonly publishedBefore: boolean;
  readonly findLiveStatus: LiveStatus;
  readonly notify: () => Promise<void>;
}): Promise<void> {
  const next = statusOf(args.doc);
  if (next === "published") {
    await args.notify();
    return;
  }
  if (!args.publishedBefore) return;
  const id = idOf(args.doc);
  if (id === undefined) return;
  const live = await args.findLiveStatus(id);
  if (live !== "draft") return;
  await args.notify();
}

export async function notifyPortfolioOnProjectDelete(args: {
  readonly doc: unknown;
  readonly notify: () => Promise<void>;
}): Promise<void> {
  if (statusOf(args.doc) !== "published") return;
  await args.notify();
}

async function liveProjectStatus(payload: Payload, id: number, req?: ReadRequest): Promise<ProjectStatus | undefined> {
  try {
    const doc = await payload.findByID({
      collection: "projects",
      depth: 0,
      disableErrors: true,
      draft: false,
      id,
      overrideAccess: true,
      req,
    });
    if (!doc) return "draft";
    return statusOf(doc);
  } catch (error: unknown) {
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
    return undefined;
  }
}

function schedule(task: Promise<void>): void {
  void task.catch((error: unknown) => {
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
  });
}

export const rememberProjectPublishedBeforeChange: CollectionBeforeChangeHook = async ({ originalDoc, req }) => {
  const id = idOf(originalDoc);
  const remembered = publishedBeforeMap(req.context);
  if (id === undefined) return;
  remembered.set(id, false);
  const live = await liveProjectStatus(req.payload, id);
  remembered.set(id, live === "published");
};

export const revalidatePortfolioAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  const id = idOf(doc);
  const publishedBefore = publishedBeforeChange(req.context, id);
  schedule(
    notifyPortfolioOnProjectChange({
      doc,
      publishedBefore,
      findLiveStatus: (projectId) => liveProjectStatus(req.payload, projectId, req),
      notify: () => sendPortfolioRevalidate(process.env, globalThis.fetch),
    }),
  );
  return doc;
};

export const revalidatePortfolioAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  schedule(
    notifyPortfolioOnProjectDelete({
      doc,
      notify: () => sendPortfolioRevalidate(process.env, globalThis.fetch),
    }),
  );
};
