import type { Payload } from "payload";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function addMediaId(value: unknown, ids: Set<number>): void {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    ids.add(value);
    return;
  }
  if (!isRecord(value)) return;
  const { id } = value;
  if (typeof id === "number" && Number.isInteger(id) && id > 0) ids.add(id);
}

function isMediaNode(value: Record<string, unknown>): boolean {
  return value.type === "upload" || value.relationTo === "media";
}

function walk(value: unknown, ids: Set<number>): void {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, ids);
    return;
  }
  if (!isRecord(value)) return;
  if (isMediaNode(value)) addMediaId("value" in value ? value.value : value.id, ids);
  for (const child of Object.values(value)) walk(child, ids);
}

/** Media ids on one document: its cover, plus upload nodes in the rich text. */
export function mediaIdsInDocument(doc: unknown): number[] {
  if (!isRecord(doc)) return [];
  const ids = new Set<number>();
  addMediaId(doc.cover, ids);
  walk(doc.content, ids);
  walk(doc.leadPhoto, ids);
  walk(doc.sidebarPhoto, ids);
  walk(doc.sections, ids);
  return [...ids];
}

async function collectPublishedMedia(
  payload: Payload,
  collection: "posts" | "pages",
  select: Record<string, true>,
): Promise<number[]> {
  const ids = new Set<number>();
  let page = 1;
  for (;;) {
    const result = await payload.find({
      collection,
      depth: 0,
      draft: false,
      limit: 100,
      overrideAccess: true,
      page,
      select,
      where: { _status: { equals: "published" } },
    });
    for (const doc of result.docs) {
      for (const id of mediaIdsInDocument(doc)) ids.add(id);
    }
    if (!result.hasNextPage) return [...ids];
    page += 1;
  }
}

/** Ids referenced by published posts and pages. Drafts, notes, and journal are not included. */
export async function publishedMediaIds(payload: Payload): Promise<number[]> {
  const ids = new Set<number>();
  for (const id of await collectPublishedMedia(payload, "posts", { content: true, cover: true })) ids.add(id);
  for (const id of await collectPublishedMedia(payload, "pages", {
    leadPhoto: true,
    sidebarPhoto: true,
    sections: true,
  })) {
    ids.add(id);
  }
  return [...ids];
}
