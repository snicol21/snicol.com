import { siteOrigin } from "@snicol/ui/site-title";
import {
  type CollectionAfterChangeHook,
  type CollectionAfterDeleteHook,
  type CollectionBeforeChangeHook,
  type Payload,
} from "payload";
import { previousBlogSlug, revalidateChangedPost, revalidateDeletedPost } from "./revalidate-blog";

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

type ReadRequest = NonNullable<Parameters<Payload["findByID"]>[0]["req"]>;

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

function publishedBeforeMap(context: { [key: string]: unknown }): Map<number, boolean> {
  const existing = context[publishedBeforeKey];
  if (existing instanceof Map) return existing;
  const created = new Map<number, boolean>();
  context[publishedBeforeKey] = created;
  return created;
}

export function publishedBeforeChange(context: { readonly [key: string]: unknown }, id: number | undefined): boolean {
  if (id === undefined) return false;
  const remembered = context[publishedBeforeKey];
  if (!(remembered instanceof Map)) return false;
  return remembered.get(id) === true;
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

async function livePostStatus(payload: Payload, id: number, req?: ReadRequest): Promise<PostStatus | undefined> {
  try {
    const doc = await payload.findByID({
      collection: "posts",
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

const inflight = new Set<Promise<void>>();

function schedule(task: Promise<void>): void {
  const tracked = task.catch((error: unknown) => {
    logRevalidateError({ reason: error instanceof Error ? error.name : "Error" });
  });
  inflight.add(tracked);
  void tracked.finally(() => {
    inflight.delete(tracked);
  });
}

export async function settleRevalidateHooks(): Promise<void> {
  while (inflight.size > 0) await Promise.all([...inflight]);
}

export const rememberPublishedBeforeChange: CollectionBeforeChangeHook = async ({ originalDoc, req }) => {
  const id = idOf(originalDoc);
  const remembered = publishedBeforeMap(req.context);
  if (id === undefined) return;
  remembered.set(id, false);
  const live = await livePostStatus(req.payload, id);
  remembered.set(id, live === "published");
};

export const revalidateHomeAfterChange: CollectionAfterChangeHook = ({ doc, req }) => {
  const id = idOf(doc);
  const publishedBefore = publishedBeforeChange(req.context, id);
  const findLiveStatus = (postId: number) => livePostStatus(req.payload, postId, req);
  schedule(
    (async () => {
      await notifyHomeOnPostChange({
        doc,
        publishedBefore,
        findLiveStatus,
        notify: () => sendHomeRevalidate(process.env, globalThis.fetch),
      });
      await revalidateChangedPost({
        doc,
        publishedBefore,
        previousSlug: previousBlogSlug(req.context, id),
        findLiveStatus,
      });
    })(),
  );
  return doc;
};

export const revalidateHomeAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  schedule(
    (async () => {
      await notifyHomeOnPostDelete({
        doc,
        notify: () => sendHomeRevalidate(process.env, globalThis.fetch),
      });
      await revalidateDeletedPost(doc);
    })(),
  );
};
