import { coverFrom, isEditorState, type PublishedPost } from "./published-post";
import type { Post } from "./payload-types";

export const privateCollections = ["notes", "journal"] as const;

export type PrivateCollection = (typeof privateCollections)[number];

export type PrivateEntry = {
  readonly id: number;
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  readonly updatedAt: string;
  readonly content: Post["content"];
  readonly cover: PublishedPost["cover"];
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function toPrivateEntry(doc: unknown): PrivateEntry | undefined {
  if (!isRecord(doc)) return undefined;
  if (typeof doc.id !== "number" || !Number.isInteger(doc.id)) return undefined;
  if (typeof doc.title !== "string" || typeof doc.slug !== "string" || typeof doc.updatedAt !== "string") return undefined;
  if (!slugPattern.test(doc.slug) || !isEditorState(doc.content)) return undefined;
  const excerpt = typeof doc.excerpt === "string" ? doc.excerpt : "";
  return {
    id: doc.id,
    slug: doc.slug,
    title: doc.title,
    excerpt,
    updatedAt: doc.updatedAt,
    content: doc.content,
    cover: coverFrom(doc.cover),
  };
}

export type PrivateCollectionCopy = {
  readonly cue: string;
  readonly empty: string;
  readonly path: "/journal" | "/notes";
  readonly title: "Journal" | "Notes";
};

export function privateCollectionCopy(collection: PrivateCollection): PrivateCollectionCopy {
  switch (collection) {
    case "notes":
      return { cue: "Read note", empty: "No notes yet.", path: "/notes", title: "Notes" };
    case "journal":
      return { cue: "Read entry", empty: "No journal entries yet.", path: "/journal", title: "Journal" };
    default: {
      const unreachable: never = collection;
      return unreachable;
    }
  }
}
