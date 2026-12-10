import { siteMenuGroups, siteRoutes } from "./site-routes";

export const pendingDelayMs = 250;
export const pendingMinVisibleMs = 400;
export const pendingSafetyMs = 8000;

const pendingLabelLimit = 40;

/**
 * Speculation Rules set this flag on a prerendered document and clear it
 * before dispatching prerenderingchange. The cue reads the flag, so it stays
 * off until the page is activated.
 */
export function prerenderBlocksCue(doc: object): boolean {
  return Reflect.get(doc, "prerendering") === true;
}

export type PendingLocation = {
  readonly origin: string;
  readonly pathname: string;
  readonly search: string;
};

export type PendingActivation = "load" | "client" | "ignore";

const routeLabelByPath = new Map<string, string>();
for (const route of siteRoutes) routeLabelByPath.set(route.path, route.label);
for (const group of siteMenuGroups) {
  for (const item of group.items) {
    if (item.kind === "sign-out") continue;
    routeLabelByPath.set(item.path, item.label);
  }
}

function readFlag(event: Event, key: "altKey" | "ctrlKey" | "metaKey" | "shiftKey"): boolean {
  return Reflect.get(event, key) === true;
}

function readButton(event: Event): number | undefined {
  const value: unknown = Reflect.get(event, "button");
  return typeof value === "number" ? value : undefined;
}

function eventElement(target: EventTarget | null): Element | undefined {
  if (target instanceof Element) return target;
  if (target instanceof Node) {
    const parent = target.parentElement;
    if (parent instanceof Element) return parent;
  }
  return undefined;
}

function resolvedUrl(anchor: HTMLAnchorElement): URL | undefined {
  try {
    return new URL(anchor.href);
  } catch {
    return undefined;
  }
}

function sameDocument(url: URL, location: PendingLocation): boolean {
  return url.origin === location.origin && url.pathname === location.pathname && url.search === location.search;
}

function compactText(value: string | null): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function routePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname;
}

/** The anchor that should show a cue, or undefined when the click should stay quiet. */
export function pendingTarget(event: Event, location: PendingLocation): HTMLAnchorElement | undefined {
  if (readButton(event) !== 0) return undefined;
  if (readFlag(event, "metaKey") || readFlag(event, "ctrlKey") || readFlag(event, "shiftKey") || readFlag(event, "altKey")) {
    return undefined;
  }
  const element = eventElement(event.target);
  const closest = element?.closest("a[href]");
  if (!(closest instanceof HTMLAnchorElement)) return undefined;
  const frame = closest.getAttribute("target");
  if (frame !== null && frame !== "" && frame !== "_self") return undefined;
  if (closest.hasAttribute("download") || closest.hasAttribute("data-no-pending")) return undefined;
  const url = resolvedUrl(closest);
  if (!url) return undefined;
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
  if (sameDocument(url, location)) return undefined;
  return closest;
}

/**
 * Called after the click, once other handlers have had a turn to prevent default.
 * A prevented same-origin click whose path changed is a client navigation.
 * Any other prevented click is not a navigation.
 */
export function pendingActivation(
  defaultPrevented: boolean,
  anchor: HTMLAnchorElement,
  location: PendingLocation,
): PendingActivation {
  if (!defaultPrevented) return "load";
  const url = resolvedUrl(anchor);
  if (!url) return "ignore";
  if (url.origin === location.origin && url.pathname !== location.pathname) return "client";
  return "ignore";
}

function headingText(anchor: HTMLAnchorElement): string | undefined {
  const heading = anchor.querySelector("h2, h3, .catalog-row-title");
  if (!heading) return undefined;
  const text = compactText(heading.textContent);
  return text.length > 0 ? text : undefined;
}

function labelledText(anchor: HTMLAnchorElement): string | undefined {
  const labelledBy = anchor.getAttribute("aria-labelledby");
  if (labelledBy === null) return undefined;
  const id = labelledBy.split(/\s+/).find((part) => part.length > 0);
  if (id === undefined) return undefined;
  const node = anchor.ownerDocument.getElementById(id);
  if (!node) return undefined;
  const text = compactText(node.textContent);
  return text.length > 0 ? text : undefined;
}

/** Name used in the polite status: `Loading <label>`. */
export function pendingLabel(anchor: HTMLAnchorElement): string {
  const url = resolvedUrl(anchor);
  const known = url ? routeLabelByPath.get(routePath(url.pathname)) : undefined;
  if (known !== undefined) return known;
  const labelled = labelledText(anchor);
  if (labelled !== undefined) return labelled;
  const aria = compactText(anchor.getAttribute("aria-label"));
  if (aria.length > 0) return aria;
  const heading = headingText(anchor);
  if (heading !== undefined) return heading;
  const text = compactText(anchor.textContent);
  if (text.length > 0 && text.length < pendingLabelLimit) return text;
  return "page";
}
