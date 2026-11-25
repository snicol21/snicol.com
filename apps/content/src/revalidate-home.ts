import { siteOrigin } from "@snicol/ui/site-title";
import {
  NotFound,
  type CollectionAfterChangeHook,
  type CollectionAfterDeleteHook,
  type CollectionBeforeChangeHook,
  type Payload,
} from "payload";

const timeoutMs = 2000;
const secretHeader = "x-revalidate-secret";
const publishedBeforeKey = "snicolPublishedBefore";

type RevalidateEnv = {
  readonly HOME_ORIGIN?: string;
  readonly REVALIDATE_SECRET?: string;
  readonly [key: string]: string | undefined;
};

type PostStatus = "draft" | "published";

type LiveStatus = (id: number) => Promise<PostStatus | undefined>;

function logRevalidateError(detail: { readonly reason?: string; readonly status?: number }): void {
  console.error({ source: "revalidate-home", ...detail });
}

function statusOf(doc: unknown): PostStatus | undefined {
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

export function homeRevalidateUrl(env: RevalidateEnv): string | undefined {
  const configured = env.HOME_ORIGIN?.trim();
  const origin = configured && configured.length > 0 ? configured : siteOrigin;
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return undefined;
    return new URL("/api/revalidate", url.origin).href;
  } catch {
    return undefined;
  }
}

export async function sendHomeRevalidate(env: RevalidateEnv, fetchImpl: typeof fetch): Promise<void> {
  const secret = env.REVALIDATE_SECRET?.trim();
  if (!secret) {
    logRevalidateError({ reason: "missing-secret" });
    return;
  }
  const url = homeRevalidateUrl(env);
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

export function publishedBeforeChange(context: { readonly [key: string]: unknown }): boolean {
  return context[publishedBeforeKey] === true;
}

export async function notifyHomeOnPostChange(args: {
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

export async function notifyHomeOnPostDelete(args: {
  readonly doc: unknown;
  readonly notify: () => Promise<void>;
}): Promise<void> {
  if (statusOf(args.doc) !== "published") return;
  await args.notify();
}

async function livePostStatus(payload: Payload, id: number): Promise<PostStatus | undefined> {
  try {
    const doc = await payload.findByID({
      collection: "posts",
      depth: 0,
      draft: false,
      id,
      overrideAccess: true,
    });
    return statusOf(doc);
  } catch (error: unknown) {
    // Unpublish removes the published row, and findByID then throws NotFound.
    if (error instanceof NotFound) return "draft";
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
    return undefined;
  }
}

function schedule(task: Promise<void>): void {
  void task.catch((error: unknown) => {
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
  });
}

export const rememberPublishedBeforeChange: CollectionBeforeChangeHook = async ({ originalDoc, req }) => {
  const id = idOf(originalDoc);
  req.context[publishedBeforeKey] = false;
  if (id === undefined) return;
  const live = await livePostStatus(req.payload, id);
  req.context[publishedBeforeKey] = live === "published";
};

export const revalidateHomeAfterChange: CollectionAfterChangeHook = ({ doc, req }) => {
  schedule(
    notifyHomeOnPostChange({
      doc,
      publishedBefore: publishedBeforeChange(req.context),
      findLiveStatus: (id) => livePostStatus(req.payload, id),
      notify: () => sendHomeRevalidate(process.env, globalThis.fetch),
    }),
  );
  return doc;
};

export const revalidateHomeAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  schedule(
    notifyHomeOnPostDelete({
      doc,
      notify: () => sendHomeRevalidate(process.env, globalThis.fetch),
    }),
  );
};
