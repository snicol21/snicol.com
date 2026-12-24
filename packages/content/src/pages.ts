const timeoutMs = 2000;
const revalidateSeconds = 600;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaFilePath = /^\/(?:cms\/)?api\/media\/file\/[A-Za-z0-9][A-Za-z0-9._-]*$/;

export const pagesCollectionPath = "/cms/api/pages";

export type PageMedia = {
  readonly url: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
};

export type PagePhoto = {
  readonly portrait: string | null;
  readonly media: PageMedia | null;
  readonly alt: string | null;
  readonly caption: string | null;
  readonly framed: boolean;
};

export type PageEntry = {
  readonly title: string;
  readonly organization: string;
  readonly meta: string | null;
  readonly body: string | null;
};

export type PageLink = {
  readonly label: string;
  readonly href: string;
  readonly external: boolean;
};

export type TextBlock = {
  readonly kind: "text";
  readonly heading: string | null;
  readonly aside: string | null;
  readonly subtitle: string | null;
  readonly meta: string | null;
  readonly paragraphs: readonly string[];
  readonly bullets: readonly string[];
  readonly entries: readonly PageEntry[];
};

export type ImageBlock = {
  readonly kind: "image";
  readonly images: readonly PagePhoto[];
};

export type CtaBlock = {
  readonly kind: "cta";
  readonly heading: string | null;
  readonly body: string | null;
  readonly links: readonly PageLink[];
};

export type PageBlock = TextBlock | ImageBlock | CtaBlock;

export type CmsPage = {
  readonly slug: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly metaDescription: string | null;
  readonly leadPhoto: PagePhoto | null;
  readonly sidebarPhoto: PagePhoto | null;
  readonly sections: readonly PageBlock[];
};

export type LoadPublishedPageOptions = {
  readonly slug: string;
  readonly origin: string;
  readonly tag?: string;
  readonly fetchImpl?: typeof fetch;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function textList(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry === "string") {
      const text = optionalText(entry);
      if (text) items.push(text);
      continue;
    }
    if (!isRecord(entry)) continue;
    const text = optionalText(entry.text);
    if (text) items.push(text);
  }
  return items;
}

function positiveSize(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  return value;
}

function mediaUrl(value: string): string | undefined {
  if (value.startsWith("https://")) {
    try {
      if (new URL(value).hostname.endsWith(".public.blob.vercel-storage.com")) return value;
    } catch {
      return undefined;
    }
    return undefined;
  }
  if (!mediaFilePath.test(value)) return undefined;
  if (value.startsWith("/cms/")) return value;
  return `/cms${value}`;
}

export function pageMediaFrom(value: unknown): PageMedia | null {
  if (typeof value === "number") return null;
  if (!isRecord(value)) return null;
  if (typeof value.url !== "string") return null;
  const url = mediaUrl(value.url);
  const alt = optionalText(value.alt) ?? "";
  const width = positiveSize(value.width);
  const height = positiveSize(value.height);
  if (!url || width === undefined || height === undefined) return null;
  return { url, alt, width, height };
}

export function pagePhotoFrom(value: unknown): PagePhoto | null {
  if (!isRecord(value)) return null;
  const portrait = optionalText(value.portrait);
  const media = pageMediaFrom(value.media);
  if (!portrait && !media) return null;
  return {
    portrait,
    media,
    alt: optionalText(value.alt),
    caption: optionalText(value.caption),
    framed: value.framed === true,
  };
}

function pageEntry(value: unknown): PageEntry | undefined {
  if (!isRecord(value)) return undefined;
  const title = optionalText(value.title);
  const organization = optionalText(value.organization);
  if (!title || !organization) return undefined;
  return {
    title,
    organization,
    meta: optionalText(value.meta),
    body: optionalText(value.body),
  };
}

function pageLink(value: unknown): PageLink | undefined {
  if (!isRecord(value)) return undefined;
  const label = optionalText(value.label);
  const href = optionalText(value.href);
  if (!label || !href) return undefined;
  return { label, href, external: value.external === true };
}

function textBlock(value: Record<string, unknown>): TextBlock {
  const entries: PageEntry[] = [];
  if (Array.isArray(value.entries)) {
    for (const entry of value.entries) {
      const parsed = pageEntry(entry);
      if (parsed) entries.push(parsed);
    }
  }
  return {
    kind: "text",
    heading: optionalText(value.heading),
    aside: optionalText(value.aside),
    subtitle: optionalText(value.subtitle),
    meta: optionalText(value.meta),
    paragraphs: textList(value.paragraphs),
    bullets: textList(value.bullets),
    entries,
  };
}

function imageBlock(value: Record<string, unknown>): ImageBlock | undefined {
  if (!Array.isArray(value.images) || value.images.length === 0) return undefined;
  const images: PagePhoto[] = [];
  for (const image of value.images) {
    const photo = pagePhotoFrom(image);
    if (photo) images.push(photo);
  }
  if (images.length === 0) return undefined;
  return { kind: "image", images };
}

function ctaBlock(value: Record<string, unknown>): CtaBlock | undefined {
  const links: PageLink[] = [];
  if (Array.isArray(value.links)) {
    for (const link of value.links) {
      const parsed = pageLink(link);
      if (parsed) links.push(parsed);
    }
  }
  const heading = optionalText(value.heading);
  const body = optionalText(value.body);
  if (!heading && !body && links.length === 0) return undefined;
  return { kind: "cta", heading, body, links };
}

export function pageBlockFrom(value: unknown): PageBlock | undefined {
  if (!isRecord(value)) return undefined;
  const blockType = value.blockType;
  if (blockType === "text") return textBlock(value);
  if (blockType === "image") return imageBlock(value);
  if (blockType === "cta") return ctaBlock(value);
  return undefined;
}

export function cmsPageFromPayload(doc: unknown): CmsPage | undefined {
  if (!isRecord(doc)) return undefined;
  if (doc._status !== undefined && doc._status !== "published") return undefined;
  const slug = optionalText(doc.slug);
  const title = optionalText(doc.title);
  if (!slug || !slugPattern.test(slug) || !title) return undefined;
  const sections: PageBlock[] = [];
  if (Array.isArray(doc.sections)) {
    for (const section of doc.sections) {
      const block = pageBlockFrom(section);
      if (block) sections.push(block);
    }
  }
  return {
    slug,
    title,
    subtitle: optionalText(doc.subtitle),
    metaDescription: optionalText(doc.metaDescription),
    leadPhoto: pagePhotoFrom(doc.leadPhoto),
    sidebarPhoto: pagePhotoFrom(doc.sidebarPhoto),
    sections,
  };
}

export function cmsPageFromList(payload: unknown, slug: string): CmsPage | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.docs)) return undefined;
  for (const doc of payload.docs) {
    const page = cmsPageFromPayload(doc);
    if (page?.slug === slug) return page;
  }
  return undefined;
}

export function publishedPageUrl(origin: string, slug: string): string {
  const url = new URL(pagesCollectionPath, origin);
  url.searchParams.set("depth", "1");
  url.searchParams.set("draft", "false");
  url.searchParams.set("limit", "1");
  url.searchParams.set("where[slug][equals]", slug);
  url.searchParams.set("where[_status][equals]", "published");
  return url.href;
}

function logFailure(detail: { readonly status?: number; readonly reason?: string }): void {
  console.error({ source: "cms-pages", ...detail });
}

export async function loadPublishedPage(options: LoadPublishedPageOptions): Promise<CmsPage | undefined> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  try {
    const init: RequestInit & { next?: { revalidate: number; tags: string[] } } = {
      signal: AbortSignal.timeout(timeoutMs),
    };
    if (options.tag) {
      init.next = { revalidate: revalidateSeconds, tags: [options.tag] };
    }
    const response = await fetchImpl(publishedPageUrl(options.origin, options.slug), init);
    if (!response.ok) {
      await response.body?.cancel();
      logFailure({ status: response.status });
      return undefined;
    }
    const payload: unknown = await response.json();
    const page = cmsPageFromList(payload, options.slug);
    if (!page) {
      logFailure({ reason: "unexpected-payload" });
      return undefined;
    }
    return page;
  } catch (error) {
    logFailure({ reason: error instanceof Error ? error.name : "Error" });
    return undefined;
  }
}
