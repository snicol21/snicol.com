import { RichText } from "@payloadcms/richtext-lexical/react";
import type { PublishedPost } from "@/published-post";

function codeText(fields: { code?: unknown }): string {
  return typeof fields.code === "string" ? fields.code : "";
}

export function BlogBody({ content }: { content: PublishedPost["content"] }) {
  return (
    <RichText
      converters={({ defaultConverters }) => ({
        ...defaultConverters,
        blocks: {
          Code: ({ node }: { node: { fields: { code?: unknown } } }) => (
            <pre className="blog-code" tabIndex={0}>
              <code>{codeText(node.fields)}</code>
            </pre>
          ),
        },
      })}
      data={content}
    />
  );
}
