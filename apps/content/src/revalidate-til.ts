import { revalidatePath, revalidateTag } from "next/cache";
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from "payload";

const expireProfile = { expire: 0 } as const;

function statusOf(doc: unknown): "draft" | "published" | undefined {
  if (typeof doc !== "object" || doc === null || !("_status" in doc)) return undefined;
  const { _status } = doc;
  if (_status === "draft" || _status === "published") return _status;
  return undefined;
}

export function refreshTilPages(): void {
  try {
    revalidateTag("til-notes", expireProfile);
    revalidatePath("/til");
  } catch {
    // Seed scripts and unit tests run outside a Next request.
  }
}

export const revalidateTilAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  if (statusOf(doc) === "published" || statusOf(doc) === "draft") refreshTilPages();
  return doc;
};

export const revalidateTilAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  if (statusOf(doc) === "published") refreshTilPages();
};
