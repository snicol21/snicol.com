import type { Payload } from "payload";
import type { Post } from "./payload-types";

const publishedSlug = "fake-demo-quick-brown-fox";
const draftSlug = "fake-demo-draft-unsent";

function demoBody(text: string): Post["content"] {
  return {
    root: {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [
            {
              type: "text",
              detail: 0,
              format: 0,
              mode: "normal",
              style: "",
              text,
              version: 1,
            },
          ],
          direction: "ltr",
          format: "",
          indent: 0,
          textFormat: 0,
          textStyle: "",
          version: 1,
        },
      ],
      direction: "ltr",
      format: "",
      indent: 0,
      version: 1,
    },
  };
}

async function slugExists(payload: Payload, slug: string): Promise<boolean> {
  const found = await payload.find({
    collection: "posts",
    depth: 0,
    draft: true,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: slug } },
  });
  return found.docs.length > 0;
}

export async function seedDemoContent(payload: Payload): Promise<void> {
  if (!(await slugExists(payload, publishedSlug))) {
    await payload.create({
      collection: "posts",
      overrideAccess: true,
      draft: false,
      data: {
        title: "FAKE DEMO: The quick brown fox files a post",
        slug: publishedSlug,
        excerpt: "FAKE DEMO. This excerpt is not a real note from Spencer.",
        content: demoBody(
          "FAKE DEMO. This body is placeholder copy for local development and preview. It is not a real post.",
        ),
        publishedAt: "2026-01-15T12:00:00.000Z",
        tags: ["fake-demo"],
        _status: "published",
      },
    });
  }

  if (!(await slugExists(payload, draftSlug))) {
    await payload.create({
      collection: "posts",
      overrideAccess: true,
      draft: true,
      data: {
        title: "FAKE DEMO DRAFT: Unsent and not public",
        slug: draftSlug,
        excerpt: "FAKE DEMO DRAFT. Anonymous readers must not see this.",
        content: demoBody("FAKE DEMO DRAFT. This draft must not appear on the public blog or in anonymous REST."),
        tags: ["fake-demo", "draft"],
        _status: "draft",
      },
    });
  }
}
