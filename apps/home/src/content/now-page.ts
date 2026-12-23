import { siteOrigin } from "@snicol/ui/site-title";
import { siteRouteLabel } from "@snicol/ui/site-routes";

const timeoutMs = 2000;
const revalidateSeconds = 600;

export const nowPageTag = "now-page";

export type NowItem = {
  readonly category: string | null;
  readonly title: string;
  readonly body: string;
  readonly href: string | null;
  readonly linkLabel: string | null;
};

export type NowPageContent = {
  readonly lede: string;
  readonly updatedLine: string;
  readonly items: readonly NowItem[];
};

export const fallbackNowPage: NowPageContent = {
  lede: "What I'm building and what has my attention right now.",
  updatedLine: "Last updated November 15, 2026.",
  items: [
    {
      category: "Building",
      title: "This site",
      body: `snicol.com and @snicol/ui, the design system behind it. ${siteRouteLabel("home")}, ${siteRouteLabel("work")} and ${siteRouteLabel("design")} share one theme, and any new site can pick it up by installing one package.`,
      href: "/design",
      linkLabel: "See the design system",
    },
    {
      category: "Building",
      title: "Automated Insights at Mayo Clinic Platform",
      body: "A research app that turns plain-language requests into patient cohorts. I lead a team of three engineers and own the front-end design.",
      href: "/resume",
      linkLabel: "See my resume",
    },
  ],
};

type LoadNowPageOptions = {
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

export function nowUpdatedLine(label: unknown, updatedAt: unknown): string {
  const named = optionalText(label);
  if (named) return named.endsWith(".") ? named : `${named}.`;
  if (typeof updatedAt !== "string") return fallbackNowPage.updatedLine;
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return fallbackNowPage.updatedLine;
  return `Last updated ${updatedDate.format(date)}.`;
}

function nowItem(value: unknown): NowItem | undefined {
  if (!isRecord(value)) return undefined;
  const title = optionalText(value.title);
  const body = optionalText(value.body);
  if (!title || !body) return undefined;
  return {
    category: optionalText(value.category),
    title,
    body,
    href: optionalText(value.href),
    linkLabel: optionalText(value.linkLabel),
  };
}

export function nowPageFromPayload(payload: unknown): NowPageContent | undefined {
  if (!isRecord(payload)) return undefined;
  const lede = optionalText(payload.lede);
  if (!lede) return undefined;
  if (!Array.isArray(payload.items) || payload.items.length === 0) return undefined;
  const items: NowItem[] = [];
  for (const entry of payload.items) {
    const item = nowItem(entry);
    if (item) items.push(item);
  }
  if (items.length === 0) return undefined;
  return {
    lede,
    updatedLine: nowUpdatedLine(payload.updatedAtLabel, payload.updatedAt),
    items,
  };
}

function nowGlobalUrl(): string {
  return new URL("/cms/api/globals/now", siteOrigin).href;
}

function logFailure(detail: { readonly status?: number; readonly reason?: string }): void {
  console.error({ source: "now-page", ...detail });
}

export async function loadNowPage(options?: LoadNowPageOptions): Promise<NowPageContent> {
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  try {
    const response = await fetchImpl(nowGlobalUrl(), {
      next: { revalidate: revalidateSeconds, tags: [nowPageTag] },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      logFailure({ status: response.status });
      return fallbackNowPage;
    }
    const payload: unknown = await response.json();
    const page = nowPageFromPayload(payload);
    if (!page) {
      logFailure({ reason: "unexpected-payload" });
      return fallbackNowPage;
    }
    return page;
  } catch (error) {
    logFailure({ reason: error instanceof Error ? error.name : "Error" });
    return fallbackNowPage;
  }
}
