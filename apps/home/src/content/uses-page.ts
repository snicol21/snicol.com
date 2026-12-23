import { siteOrigin } from "@snicol/ui/site-title";

const timeoutMs = 2000;
const revalidateSeconds = 600;

export const usesPageTag = "uses-page";

export type UsesItem = {
  readonly name: string;
  readonly description: string;
  readonly href: string | null;
};

export type UsesGroup = {
  readonly title: string;
  readonly items: readonly UsesItem[];
};

export type UsesPageContent = {
  readonly lede: string;
  readonly updatedLine: string;
  readonly groups: readonly UsesGroup[];
};

export const fallbackUsesPage: UsesPageContent = {
  lede: "The software, stack, and workflow I use to build snicol.com.",
  updatedLine: "Last updated December 23, 2026.",
  groups: [
    {
      title: "Software & Stack",
      items: [
        {
          name: "Next.js",
          description: "App Router for Home, Portfolio, Design, and Content.",
          href: "https://nextjs.org",
        },
        {
          name: "TypeScript",
          description: "Typed across the apps and packages in this repo.",
          href: "https://www.typescriptlang.org",
        },
        {
          name: "pnpm",
          description: "Workspace package manager for snicol.com.",
          href: "https://pnpm.io",
        },
        {
          name: "Payload CMS",
          description: "Blog, notes, journal, Today I Learned, Now, and Uses.",
          href: "https://payloadcms.com",
        },
        {
          name: "Neon Postgres",
          description: "Database for Payload CMS.",
          href: "https://neon.tech",
        },
        {
          name: "Vercel",
          description: "Hosting for the site.",
          href: "https://vercel.com",
        },
        {
          name: "@snicol/ui",
          description: "Shared design system for Home, Portfolio, and Design.",
          href: "/design",
        },
      ],
    },
    {
      title: "Workflow",
      items: [
        {
          name: "GitHub",
          description: "Source, pull requests, and CI.",
          href: "https://github.com/snicol21/snicol.com",
        },
        {
          name: "snicol CLI",
          description: "Terminal command for posts, notes, journal, Now, and Today I Learned.",
          href: "/cli",
        },
      ],
    },
  ],
};

type LoadUsesPageOptions = {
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

const updatedDate = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

export function usesUpdatedLine(label: unknown, updatedAt: unknown): string {
  const named = optionalText(label);
  if (named) return named.endsWith(".") ? named : `${named}.`;
  if (typeof updatedAt !== "string") return fallbackUsesPage.updatedLine;
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return fallbackUsesPage.updatedLine;
  return `Last updated ${updatedDate.format(date)}.`;
}

function usesItem(value: unknown): UsesItem | undefined {
  if (!isRecord(value)) return undefined;
  const name = optionalText(value.name);
  const description = optionalText(value.description);
  if (!name || !description) return undefined;
  return {
    name,
    description,
    href: optionalText(value.href),
  };
}

function usesGroup(value: unknown): UsesGroup | undefined {
  if (!isRecord(value)) return undefined;
  const title = optionalText(value.title);
  if (!title || !Array.isArray(value.items)) return undefined;
  const items: UsesItem[] = [];
  for (const entry of value.items) {
    const item = usesItem(entry);
    if (item) items.push(item);
  }
  if (items.length === 0) return undefined;
  return { title, items };
}

export function usesPageFromPayload(payload: unknown): UsesPageContent | undefined {
  if (!isRecord(payload)) return undefined;
  const lede = optionalText(payload.lede);
  if (!lede) return undefined;
  if (!Array.isArray(payload.groups) || payload.groups.length === 0) return undefined;
  const groups: UsesGroup[] = [];
  for (const entry of payload.groups) {
    const group = usesGroup(entry);
    if (group) groups.push(group);
  }
  if (groups.length === 0) return undefined;
  return {
    lede,
    updatedLine: usesUpdatedLine(payload.updatedAtLabel, payload.updatedAt),
    groups,
  };
}

function usesGlobalUrl(): string {
  return new URL("/cms/api/globals/uses", siteOrigin).href;
}

function logFailure(detail: { readonly status?: number; readonly reason?: string }): void {
  console.error({ source: "uses-page", ...detail });
}

export async function loadUsesPage(options?: LoadUsesPageOptions): Promise<UsesPageContent> {
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  try {
    const response = await fetchImpl(usesGlobalUrl(), {
      next: { revalidate: revalidateSeconds, tags: [usesPageTag] },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      logFailure({ status: response.status });
      return fallbackUsesPage;
    }
    const payload: unknown = await response.json();
    const page = usesPageFromPayload(payload);
    if (!page) {
      logFailure({ reason: "unexpected-payload" });
      return fallbackUsesPage;
    }
    return page;
  } catch (error) {
    logFailure({ reason: error instanceof Error ? error.name : "Error" });
    return fallbackUsesPage;
  }
}
