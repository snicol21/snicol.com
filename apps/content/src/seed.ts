import type { Payload } from "payload";
import { nowSeed } from "./now-seed";
import { aboutPageSeed } from "./pages-seed";
import type { Post } from "./payload-types";
import { projectsSeed } from "./projects-seed";
import { resumeSeed } from "./resume-seed";
import { usesSeed } from "./uses-seed";

const publishedSlug = "fake-demo-quick-brown-fox";
const draftSlug = "fake-demo-draft-unsent";
const tilPublishedSlug = "fake-demo-til-published";
const tilDraftSlug = "fake-demo-til-draft";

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

async function slugExists(payload: Payload, collection: "posts" | "til", slug: string): Promise<boolean> {
  const found = await payload.find({
    collection,
    depth: 0,
    draft: true,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: slug } },
  });
  return found.docs.length > 0;
}

function nowItemsEmpty(value: unknown): boolean {
  if (typeof value !== "object" || value === null || !("items" in value)) return true;
  return !Array.isArray(value.items) || value.items.length === 0;
}

export async function seedNowGlobal(payload: Payload): Promise<void> {
  try {
    const current = await payload.findGlobal({ slug: "now", depth: 0, overrideAccess: true });
    if (!nowItemsEmpty(current)) return;
    await payload.updateGlobal({
      slug: "now",
      overrideAccess: true,
      data: {
        lede: nowSeed.lede,
        updatedAtLabel: nowSeed.updatedAtLabel,
        items: nowSeed.items.map((item) => ({ ...item })),
      },
    });
  } catch (error: unknown) {
    // Some tests boot Payload before migrate. Production migrates first, then seeds.
    console.error({ source: "seed-now", reason: error instanceof Error ? error.name : "Error" });
  }
}

function usesGroupsEmpty(value: unknown): boolean {
  if (typeof value !== "object" || value === null || !("groups" in value)) return true;
  return !Array.isArray(value.groups) || value.groups.length === 0;
}

export async function seedUsesGlobal(payload: Payload): Promise<void> {
  try {
    const current = await payload.findGlobal({ slug: "uses", depth: 0, overrideAccess: true });
    if (!usesGroupsEmpty(current)) return;
    await payload.updateGlobal({
      slug: "uses",
      overrideAccess: true,
      data: {
        lede: usesSeed.lede,
        updatedAtLabel: usesSeed.updatedAtLabel,
        groups: usesSeed.groups.map((group) => ({
          title: group.title,
          items: group.items.map((item) => ({ ...item })),
        })),
      },
    });
  } catch (error: unknown) {
    // Some tests boot Payload before migrate. Production migrates first, then seeds.
    console.error({ source: "seed-uses", reason: error instanceof Error ? error.name : "Error" });
  }
}

function resumeExperienceEmpty(value: unknown): boolean {
  if (typeof value !== "object" || value === null || !("experience" in value)) return true;
  return !Array.isArray(value.experience) || value.experience.length === 0;
}

export async function seedResumeGlobal(payload: Payload): Promise<void> {
  try {
    const current = await payload.findGlobal({ slug: "resume", depth: 0, overrideAccess: true });
    if (!resumeExperienceEmpty(current)) return;
    await payload.updateGlobal({
      slug: "resume",
      overrideAccess: true,
      data: {
        tagline: resumeSeed.tagline,
        summary: resumeSeed.summary,
        pdfUrl: resumeSeed.pdfUrl,
        skills: resumeSeed.skills,
        experience: resumeSeed.experience.map((role) => ({
          title: role.title,
          company: role.company,
          meta: role.meta,
          bullets: role.bullets.map((bullet) => ({ text: bullet.text })),
        })),
        education: resumeSeed.education.map((entry) => ({ line: entry.line })),
        publications: resumeSeed.publications.map((publication) => ({
          title: publication.title,
          venue: publication.venue,
          url: publication.url,
          bullets: publication.bullets.map((bullet) => ({ text: bullet.text })),
        })),
        volunteering: resumeSeed.volunteering.map((role) => ({
          title: role.title,
          company: role.company,
          meta: role.meta,
          bullets: role.bullets.map((bullet) => ({ text: bullet.text })),
        })),
      },
    });
  } catch (error: unknown) {
    // Some tests boot Payload before migrate. Production migrates first, then seeds.
    console.error({ source: "seed-resume", reason: error instanceof Error ? error.name : "Error" });
  }
}

export async function seedProjectsCollection(payload: Payload): Promise<void> {
  try {
    for (const project of projectsSeed) {
      const existing = await payload.find({
        collection: "projects",
        depth: 0,
        draft: true,
        limit: 1,
        overrideAccess: true,
        where: { slug: { equals: project.slug } },
      });
      if (existing.docs.length > 0) continue;
      await payload.create({
        collection: "projects",
        overrideAccess: true,
        draft: false,
        data: {
          title: project.title,
          slug: project.slug,
          sortOrder: project.sortOrder,
          label: project.label,
          summary: project.summary,
          did: project.did,
          motif: project.motif,
          builtWith: "builtWith" in project ? [...project.builtWith] : undefined,
          readMore: "readMore" in project ? project.readMore.map((item) => ({ ...item })) : undefined,
          link: "link" in project ? { ...project.link } : undefined,
          _status: "published",
        },
      });
    }
  } catch (error: unknown) {
    // Some tests boot Payload before migrate. Production migrates first, then seeds.
    console.error({ source: "seed-projects", reason: error instanceof Error ? error.name : "Error" });
  }
}

export async function seedPagesCollection(payload: Payload): Promise<void> {
  try {
    const existing = await payload.find({
      collection: "pages",
      depth: 0,
      draft: true,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: aboutPageSeed.slug } },
    });
    if (existing.docs.length > 0) return;
    await payload.create({
      collection: "pages",
      overrideAccess: true,
      draft: false,
      data: {
        title: aboutPageSeed.title,
        slug: aboutPageSeed.slug,
        subtitle: aboutPageSeed.subtitle,
        metaDescription: aboutPageSeed.metaDescription,
        leadPhoto: { ...aboutPageSeed.leadPhoto },
        sidebarPhoto: { ...aboutPageSeed.sidebarPhoto },
        sections: aboutPageSeed.sections.map((section) => {
          if (section.blockType === "text") {
            return {
              blockType: "text" as const,
              aside: "aside" in section ? section.aside : undefined,
              heading: "heading" in section ? section.heading : undefined,
              subtitle: "subtitle" in section ? section.subtitle : undefined,
              meta: "meta" in section ? section.meta : undefined,
              paragraphs: "paragraphs" in section ? section.paragraphs.map((text) => ({ text })) : undefined,
              bullets: "bullets" in section ? section.bullets.map((text) => ({ text })) : undefined,
              entries: "entries" in section ? section.entries.map((entry) => ({ ...entry })) : undefined,
            };
          }
          if (section.blockType === "image") {
            return {
              blockType: "image" as const,
              images: section.images.map((image) => ({ ...image })),
            };
          }
          return {
            blockType: "cta" as const,
            links: section.links.map((link) => ({ ...link })),
          };
        }),
        _status: "published",
      },
    });
  } catch (error: unknown) {
    // Some tests boot Payload before migrate. Production migrates first, then seeds.
    console.error({ source: "seed-pages", reason: error instanceof Error ? error.name : "Error" });
  }
}

export async function seedDemoContent(payload: Payload): Promise<void> {
  if (!(await slugExists(payload, "posts", publishedSlug))) {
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

  if (!(await slugExists(payload, "posts", draftSlug))) {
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

  if (!(await slugExists(payload, "til", tilPublishedSlug))) {
    await payload.create({
      collection: "til",
      overrideAccess: true,
      draft: false,
      data: {
        title: "FAKE DEMO: A published Today I Learned note",
        slug: tilPublishedSlug,
        body: "FAKE DEMO. This Today I Learned note is placeholder copy for preview. It is not a real note from Spencer.",
        link: "https://snicol.com/blog",
        linkLabel: "Read the blog",
        tags: ["fake-demo"],
        publishedAt: "2026-01-16T12:00:00.000Z",
        _status: "published",
      },
    });
  }

  if (!(await slugExists(payload, "til", tilDraftSlug))) {
    await payload.create({
      collection: "til",
      overrideAccess: true,
      draft: true,
      data: {
        title: "FAKE DEMO DRAFT: Hidden Today I Learned note",
        slug: tilDraftSlug,
        body: "FAKE DEMO DRAFT. Anonymous readers must not see this Today I Learned note.",
        tags: ["fake-demo", "draft"],
        _status: "draft",
      },
    });
  }
}
