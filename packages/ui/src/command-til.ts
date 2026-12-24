import type { CommandTil } from "./command-details";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const tilPath = "/cms/api/til";
const tilLimit = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function publishedTilRequestUrl(): string {
  const url = new URL(tilPath, "https://snicol.com");
  url.searchParams.set("depth", "0");
  url.searchParams.set("draft", "false");
  url.searchParams.set("limit", String(tilLimit));
  url.searchParams.set("sort", "-publishedAt");
  url.searchParams.set("where[_status][equals]", "published");
  url.searchParams.set("select[title]", "true");
  url.searchParams.set("select[slug]", "true");
  url.searchParams.set("select[_status]", "true");
  return `${url.pathname}${url.search}`;
}

function commandTil(doc: unknown): CommandTil | undefined {
  if (!isRecord(doc)) return undefined;
  if (doc._status !== "published") return undefined;
  if (typeof doc.title !== "string" || doc.title.trim().length === 0) return undefined;
  if (typeof doc.slug !== "string" || !slugPattern.test(doc.slug)) return undefined;
  return { slug: doc.slug, title: doc.title.trim() };
}

export function publishedCommandTil(payload: unknown): readonly CommandTil[] | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.docs)) return undefined;
  const notes: CommandTil[] = [];
  for (const doc of payload.docs) {
    const note = commandTil(doc);
    if (note) notes.push(note);
  }
  return notes;
}

export async function loadPublishedCommandTil(
  fetchImpl: typeof fetch = globalThis.fetch,
  signal?: AbortSignal,
): Promise<readonly CommandTil[]> {
  try {
    const response = await fetchImpl(publishedTilRequestUrl(), {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      return [];
    }
    const payload: unknown = await response.json();
    return publishedCommandTil(payload) ?? [];
  } catch {
    return [];
  }
}
