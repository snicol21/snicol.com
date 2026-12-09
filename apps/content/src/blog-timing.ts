import { cache } from "react";
import { after } from "next/server";

// Temporary measurement for the Blog cache decision. Removed before merge.

export const blogTimingPrefix = "[blog-timing]";

export const blogTimingRoutes = ["blog", "blog-post", "blog-post-metadata", "rss", "sitemap"] as const;
export type BlogTimingRoute = (typeof blogTimingRoutes)[number];

export const blogTimingPhases = ["session", "payload", "find", "map", "render"] as const;
export type BlogTimingPhase = (typeof blogTimingPhases)[number];

export type BlogSessionRoute = "blog" | "blog-post";

export function formatBlogTiming(route: BlogTimingRoute, phase: BlogTimingPhase, ms: number): string {
  const rounded = Number.isFinite(ms) ? Math.max(0, Math.round(ms)) : 0;
  return `${blogTimingPrefix} route=${route} phase=${phase} ms=${rounded}`;
}

export function logBlogTiming(route: BlogTimingRoute, phase: BlogTimingPhase, ms: number): void {
  console.log(formatBlogTiming(route, phase, ms));
}

type Slot = {
  sessionMs: number | undefined;
  sessionRoute: BlogSessionRoute | undefined;
  sessionLogged: boolean;
  sessionScheduled: boolean;
};

function createSlot(): Slot {
  return {
    sessionMs: undefined,
    sessionRoute: undefined,
    sessionLogged: false,
    sessionScheduled: false,
  };
}

const requestSlot = cache(createSlot);

function roundedMs(ms: number): number {
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms)) : 0;
}

function writeSession(slot: Slot): void {
  if (slot.sessionLogged) return;
  if (slot.sessionRoute === undefined || slot.sessionMs === undefined) return;
  slot.sessionLogged = true;
  logBlogTiming(slot.sessionRoute, "session", slot.sessionMs);
}

function recordBlogSession(ms: number): void {
  const slot = requestSlot();
  if (slot.sessionMs !== undefined) return;
  slot.sessionMs = roundedMs(ms);
  writeSession(slot);
}

export async function timeBlogSession<T>(run: () => Promise<T>): Promise<T> {
  const started = performance.now();
  try {
    return await run();
  } finally {
    recordBlogSession(performance.now() - started);
  }
}

function noteBlogDocument(route: BlogSessionRoute): void {
  const slot = requestSlot();
  slot.sessionRoute = route;
  writeSession(slot);
  if (slot.sessionScheduled) return;
  slot.sessionScheduled = true;
  try {
    after(() => {
      writeSession(slot);
    });
  } catch {
    // after() throws outside a Next request. The page flush still logs.
  }
}

function flushBlogSession(): void {
  writeSession(requestSlot());
}

export async function timeBlogRender<T>(
  route: BlogTimingRoute,
  run: () => Promise<T>,
  sessionRoute?: BlogSessionRoute,
): Promise<T> {
  const started = performance.now();
  if (sessionRoute) noteBlogDocument(sessionRoute);
  try {
    return await run();
  } finally {
    logBlogTiming(route, "render", performance.now() - started);
    if (sessionRoute) flushBlogSession();
  }
}
