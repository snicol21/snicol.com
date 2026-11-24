import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { convertMarkdownToLexical, editorConfigFactory } from "@payloadcms/richtext-lexical";
import type { Payload, PayloadRequest, RequiredDataFromCollectionSlug } from "payload";

export const bigOSlug = "big-o-notation";

export const bigOPost = {
  title: "Big O Notation",
  slug: bigOSlug,
  author: "Spencer Nicol",
  publishedAt: "2023-03-29T00:00:00.000Z",
  excerpt:
    'For those who are new to programming, learning Big O notation can be challenging, but it\'s a crucial skill that is often tested in interviews at big companies. Through the use of Big O notation, developers can "think like a programmer".',
} as const;

export function bigOMarkdown(): string {
  return readFileSync(fileURLToPath(new URL("./big-o-notation.md", import.meta.url)), "utf8");
}

export function bigOContent(payload: Payload) {
  const posts = payload.config.collections.find((collection) => collection.slug === "posts");
  const field = posts?.fields.find((item) => "name" in item && item.name === "content" && "editor" in item);
  if (!field || !("editor" in field) || !field.editor) {
    throw new Error("Posts content field is missing its editor");
  }
  const editorConfig = editorConfigFactory.fromField({ field });
  return convertMarkdownToLexical({ editorConfig, markdown: bigOMarkdown() });
}

export async function publishBigOPost(payload: Payload, req?: PayloadRequest): Promise<"created" | "exists"> {
  const existing = await payload.find({
    collection: "posts",
    depth: 0,
    draft: true,
    limit: 1,
    overrideAccess: true,
    req,
    where: { slug: { equals: bigOSlug } },
  });
  if (existing.docs.length > 0) return "exists";

  const data: RequiredDataFromCollectionSlug<"posts"> = {
    ...bigOPost,
    _status: "published",
    content: await bigOContent(payload),
  };
  await payload.create({
    collection: "posts",
    data,
    draft: false,
    overrideAccess: true,
    req,
  });
  return "created";
}
