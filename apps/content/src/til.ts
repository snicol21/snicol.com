import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getContentPayload } from "./posts";
import { toPublishedTil, type PublishedTil } from "./published-til";

export { toPublishedTil, type PublishedTil } from "./published-til";

const tilNotesKey = ["til-notes", "v1"] as const;

export async function queryPublishedTil(): Promise<PublishedTil[]> {
  const payload = await getContentPayload();
  const result = await payload.find({
    collection: "til",
    depth: 0,
    draft: false,
    limit: 100,
    overrideAccess: true,
    sort: "-publishedAt",
    where: { _status: { equals: "published" } },
  });
  return result.docs.flatMap((doc) => {
    const note = toPublishedTil(doc);
    return note ? [note] : [];
  });
}

function logMiss(): void {
  console.log(JSON.stringify({ source: "til-cache", event: "miss", key: tilNotesKey }));
}

const cachedTil = () =>
  unstable_cache(
    async () => {
      logMiss();
      return queryPublishedTil();
    },
    [...tilNotesKey],
    { revalidate: 3600, tags: ["til-notes"] },
  )();

export const publishedTil = cache(async (): Promise<PublishedTil[]> => {
  try {
    return await cachedTil();
  } catch (error: unknown) {
    console.error({ source: "til-notes", reason: error instanceof Error ? error.name : "Error" });
    return [];
  }
});
