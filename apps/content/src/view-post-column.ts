import type { CollectionAfterReadHook, Payload } from "payload";

const postsListKey = "collection-posts";
const viewPostAccessor = "viewPost";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function columnAccessor(item: unknown): string | undefined {
  if (!isRecord(item) || typeof item.accessor !== "string") return undefined;
  return item.accessor;
}

export function withViewPostColumn(doc: unknown): unknown {
  if (!isRecord(doc) || doc.key !== postsListKey || !isRecord(doc.value) || !Array.isArray(doc.value.columns)) {
    return doc;
  }
  const columns = doc.value.columns;
  if (columns.some((item) => columnAccessor(item) === viewPostAccessor)) return doc;
  return {
    ...doc,
    value: {
      ...doc.value,
      columns: [...columns, { accessor: viewPostAccessor, active: true }],
    },
  };
}

export const addViewPostColumn: CollectionAfterReadHook = ({ doc }) => withViewPostColumn(doc);

export function ensureViewPostColumnHook(payload: Payload): void {
  const preferences = payload.collections["payload-preferences"];
  if (!preferences) return;
  const hooks = preferences.config.hooks.afterRead;
  if (hooks.some((hook) => hook === addViewPostColumn)) return;
  hooks.push(addViewPostColumn);
}
