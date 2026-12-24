import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  Payload,
} from "payload";
import { sendHomeRevalidate } from "./revalidate-home";

const publishedBeforeKey = "snicolPagePublishedBefore";

type PageStatus = "draft" | "published";

type LiveStatus = (id: number) => Promise<PageStatus | undefined>;

type ReadRequest = NonNullable<Parameters<Payload["findByID"]>[0]["req"]>;

function logRevalidateError(detail: { readonly reason?: string }): void {
  console.error({ source: "revalidate-pages", ...detail });
}

function statusOf(doc: unknown): PageStatus | undefined {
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

export async function notifyHomeOnPageChange(args: {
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

export async function notifyHomeOnPageDelete(args: {
  readonly doc: unknown;
  readonly notify: () => Promise<void>;
}): Promise<void> {
  if (statusOf(args.doc) !== "published") return;
  await args.notify();
}

async function livePageStatus(payload: Payload, id: number, req?: ReadRequest): Promise<PageStatus | undefined> {
  try {
    const doc = await payload.findByID({
      collection: "pages",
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

export const rememberPagePublishedBeforeChange: CollectionBeforeChangeHook = async ({ originalDoc, req }) => {
  const id = idOf(originalDoc);
  const remembered = publishedBeforeMap(req.context);
  if (id === undefined) return;
  remembered.set(id, false);
  const live = await livePageStatus(req.payload, id);
  remembered.set(id, live === "published");
};

export const revalidatePagesAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  const id = idOf(doc);
  const publishedBefore = publishedBeforeChange(req.context, id);
  schedule(
    notifyHomeOnPageChange({
      doc,
      publishedBefore,
      findLiveStatus: (pageId) => livePageStatus(req.payload, pageId, req),
      notify: () => sendHomeRevalidate(process.env, globalThis.fetch),
    }),
  );
  return doc;
};

export const revalidatePagesAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  schedule(
    notifyHomeOnPageDelete({
      doc,
      notify: () => sendHomeRevalidate(process.env, globalThis.fetch),
    }),
  );
};
