"use client";

import { useLayoutEffect, useRef } from "react";
import { snicolTheme } from "../tokens";
import { WordmarkText } from "./wordmark";

type WordmarkSlot = "s" | "nicol";

let wordmarkIntroPlayed = false;

function isSlot(value: string | undefined): value is WordmarkSlot {
  return value === "s" || value === "nicol";
}

function isElement(value: unknown): value is HTMLElement {
  return value instanceof HTMLElement;
}

function isWordmarkLink(value: Element | null): value is HTMLElement & { href: string } {
  if (!(value instanceof HTMLElement) || value.tagName !== "A" || !("href" in value)) return false;
  return typeof value.href === "string";
}

function px(value: number): string {
  return `${Math.round(value * 100) / 100}px`;
}

function cssNumber(value: string): number {
  const amount = Number.parseFloat(value);
  return Number.isFinite(amount) ? amount : 0;
}

function requestFrame(callback: FrameRequestCallback): number {
  if (typeof window.requestAnimationFrame === "function") return window.requestAnimationFrame(callback);
  return requestAnimationFrame(callback);
}

function cancelFrame(handle: number) {
  if (typeof window.cancelAnimationFrame === "function") {
    window.cancelAnimationFrame(handle);
    return;
  }
  if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(handle);
}

function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cssMs(value: string): number {
  const first = value.split(",")[0]?.trim() ?? "";
  const amount = cssNumber(first);
  return first.endsWith("ms") ? amount : amount * 1000;
}

export type WordmarkPace = {
  hold: number;
  step: number;
  fade: number;
  close: number;
  com: number;
};

function springStops(): { at: number; value: number }[] {
  const easing = snicolTheme.motion.easings.spring;
  const body = easing.slice(easing.indexOf("(") + 1, easing.lastIndexOf(")"));
  return body.split(",").map((part, index) => {
    const [valueText, atText] = part.trim().split(/\s+/);
    const value = Number(valueText);
    if (atText) return { at: Number(atText.replace("%", "")) / 100, value };
    return { at: index === 0 ? 0 : 1, value };
  });
}

export function springValue(amount: number): number {
  if (amount <= 0) return 0;
  if (amount >= 1) return springStops().at(-1)?.value ?? 1;
  const stops = springStops();
  let previous = stops[0] ?? { at: 0, value: 0 };
  for (const stop of stops) {
    if (amount <= stop.at) {
      const span = stop.at - previous.at;
      const mix = span === 0 ? 1 : (amount - previous.at) / span;
      return previous.value + (stop.value - previous.value) * mix;
    }
    previous = stop;
  }
  return previous.value;
}

export function closeProgress(amount: number): number {
  return Math.min(1, Math.max(0, springValue(amount)));
}

function bezierAxis(t: number, p1: number, p2: number): number {
  const rest = 1 - t;
  return 3 * rest * rest * t * p1 + 3 * rest * t * t * p2 + t * t * t;
}

function bezierSlope(t: number, p1: number, p2: number): number {
  const rest = 1 - t;
  return 3 * rest * rest * p1 + 6 * rest * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

function leaveProgress(amount: number): number {
  if (amount <= 0) return 0;
  if (amount >= 1) return 1;
  let time = amount;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slope = bezierSlope(time, 0.45, 0.55);
    if (Math.abs(slope) < 1e-4) break;
    time = Math.min(1, Math.max(0, time - (bezierAxis(time, 0.45, 0.55) - amount) / slope));
  }
  return bezierAxis(time, 0.05, 0.95);
}

export function leavingOpacity(time: number, index: number, pace: WordmarkPace): number {
  const started = pace.hold + index * pace.step;
  return 1 - leaveProgress((time - started) / pace.fade);
}

export function packOffset(time: number, widths: readonly number[], count: number, pace: WordmarkPace): number {
  let closed = 0;
  const limit = Math.min(count, widths.length);
  for (let index = 0; index < limit; index += 1) {
    const closeStart = pace.hold + index * pace.step + pace.fade;
    closed += closeProgress((time - closeStart) / pace.close) * (widths[index] ?? 0);
  }
  return closed;
}

export function wordmarkMotionEnd(count: number, pace: WordmarkPace): number {
  return pace.hold + Math.max(0, count - 1) * pace.step + pace.fade + pace.close;
}

export function comOpacity(time: number, count: number, pace: WordmarkPace): number {
  return leaveProgress((time - wordmarkMotionEnd(count, pace)) / pace.com);
}

export function isPlainWordmarkClick(event: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "detail">): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.detail > 0;
}

export function wordmarkClickStays(currentPath: string, currentSearch: string, href: string, base: string): boolean {
  const url = new URL(href, base);
  return url.pathname === currentPath && url.search === currentSearch;
}

export function packedX(
  time: number,
  fromX: number,
  widths: readonly number[],
  beforeCount: number,
  shift: number,
  pace: WordmarkPace,
  toX?: number,
): number {
  if (time <= pace.hold) return fromX;
  const total = widths.reduce((sum, width) => sum + width, 0);
  const fraction = total <= 0 ? 1 : Math.min(1, packOffset(time, widths, widths.length, pace) / total);
  const before = packOffset(time, widths, beforeCount, pace);
  const beforeEnd = widths.slice(0, Math.min(beforeCount, widths.length)).reduce((sum, width) => sum + width, 0);
  const correction = toX === undefined ? 0 : toX - (fromX + shift - beforeEnd);
  return fromX + shift * fraction - before + correction * fraction;
}

export function wordmarkFrames(
  fromX: number,
  fromY: number,
  widths: readonly number[],
  beforeCount: number,
  shift: number,
  pace: WordmarkPace,
  toX?: number,
): Keyframe[] {
  const end = wordmarkMotionEnd(widths.length, pace);
  const frames: Keyframe[] = [];
  for (let time = 0; time <= end; time += 50) {
    frames.push({
      offset: end === 0 ? 1 : time / end,
      transform: `translate3d(${px(packedX(time, fromX, widths, beforeCount, shift, pace, toX))}, ${px(fromY)}, 0)`,
    });
  }
  const last = frames[frames.length - 1];
  if (!last || last.offset !== 1) {
    frames.push({
      offset: 1,
      transform: `translate3d(${px(packedX(end, fromX, widths, beforeCount, shift, pace, toX))}, ${px(fromY)}, 0)`,
    });
  }
  return frames;
}

function readPace(node: HTMLElement): WordmarkPace {
  const style = getComputedStyle(node);
  return {
    hold: cssMs(style.getPropertyValue("--wordmark-hold")),
    step: cssMs(style.getPropertyValue("--wordmark-step")),
    fade: cssMs(style.getPropertyValue("--wordmark-fade")),
    close: cssMs(style.getPropertyValue("--wordmark-close")),
    com: cssMs(style.getPropertyValue("--wordmark-com")),
  };
}

function leaveWidths(play: HTMLElement): number[] {
  const grouped = new Map<number, number>();
  for (const node of play.querySelectorAll("[data-motion='leave']")) {
    if (!isElement(node)) continue;
    const index = Number(node.dataset.i ?? "");
    if (!Number.isInteger(index) || index < 0) continue;
    grouped.set(index, (grouped.get(index) ?? 0) + node.getBoundingClientRect().width);
  }
  return [...grouped.entries()].sort((left, right) => left[0] - right[0]).map((entry) => entry[1]);
}

function localLeft(node: HTMLElement, originLeft: number): number {
  return node.getBoundingClientRect().left - originLeft;
}

function localTop(node: HTMLElement, originTop: number): number {
  return node.getBoundingClientRect().top - originTop;
}

function measureWordmark(play: HTMLElement, mark: HTMLElement, root: HTMLElement): HTMLElement | null {
  for (const node of play.querySelectorAll("[data-motion]")) {
    if (!isElement(node)) continue;
    node.style.transform = "";
    node.style.opacity = "";
  }
  const slides = [...play.querySelectorAll("[data-motion='slide']")].filter(isElement);
  const leaves = [...play.querySelectorAll("[data-motion='leave']")].filter(isElement);
  const com = mark.querySelector(".site-shell-wordmark-com");
  const targets = {
    s: mark.querySelector(".site-shell-wordmark-s"),
    nicol: mark.querySelector(".site-shell-wordmark-n"),
  };
  if (!isElement(com) || !isElement(targets.s) || !isElement(targets.nicol)) {
    return null;
  }

  const origin = play.getBoundingClientRect();
  const moving = [...slides, ...leaves];
  const playRight = Math.max(...moving.map((node) => node.getBoundingClientRect().right));
  const overflow = Math.max(0, playRight - mark.getBoundingClientRect().right);
  const shift = Math.min(overflow, Math.max(0, origin.left - 8));
  const toX: Record<WordmarkSlot, number> = {
    s: localLeft(targets.s, origin.left),
    nicol: localLeft(targets.nicol, origin.left),
  };

  for (const node of slides) {
    const slot = isSlot(node.dataset.slot) ? node.dataset.slot : null;
    if (!slot) continue;
    node.style.setProperty("--from-x", px(localLeft(node, origin.left) - shift));
    node.style.setProperty("--from-y", px(localTop(node, origin.top)));
    node.style.setProperty("--to-x", px(toX[slot]));
  }
  for (const node of leaves) {
    node.style.setProperty("--from-x", px(localLeft(node, origin.left) - shift));
    node.style.setProperty("--from-y", px(localTop(node, origin.top)));
  }
  root.setAttribute("data-wordmark-measured", "");
  return com;
}

type PlacedGlyph = {
  node: HTMLElement;
  fromX: number;
  fromY: number;
  before: number;
  toX?: number;
  leaveIndex: number | null;
};

function placedGlyphs(play: HTMLElement, count: number): PlacedGlyph[] {
  const placed: PlacedGlyph[] = [];
  for (const node of play.querySelectorAll("[data-motion='slide'], [data-motion='leave']")) {
    if (!isElement(node)) continue;
    const fromX = cssNumber(node.style.getPropertyValue("--from-x"));
    const fromY = cssNumber(node.style.getPropertyValue("--from-y"));
    if (node.dataset.motion === "slide") {
      placed.push({
        node,
        fromX,
        fromY,
        before: node.dataset.slot === "nicol" ? count : 0,
        toX: cssNumber(node.style.getPropertyValue("--to-x")),
        leaveIndex: null,
      });
      continue;
    }
    const index = Number(node.dataset.i ?? "");
    if (!Number.isInteger(index) || index < 0) continue;
    placed.push({ node, fromX, fromY, before: index, leaveIndex: index });
  }
  return placed;
}

export function WordmarkIntro() {
  const playRef = useRef<HTMLSpanElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const play = playRef.current;
    const mark = markRef.current;
    const link = play?.closest("a") ?? null;
    if (!play || !mark || !isWordmarkLink(link)) return;

    let cancelled = false;
    let raf = 0;
    let running = false;
    let last = 0;
    let time = 0;
    let direction: 1 | -1 = 1;
    let widths: number[] = [];
    let shift = 0;
    let pace = readPace(play);
    let placed: PlacedGlyph[] = [];
    const comCandidate = mark.querySelector(".site-shell-wordmark-com");
    let comNode: HTMLElement | null = isElement(comCandidate) ? comCandidate : null;

    const endTime = () => wordmarkMotionEnd(widths.length, pace) + pace.com;
    const reduced = prefersReducedMotion;

    const apply = (at: number) => {
      for (const glyph of placed) {
        glyph.node.style.transition = "none";
        glyph.node.style.transform = `translate3d(${px(packedX(at, glyph.fromX, widths, glyph.before, shift, pace, glyph.toX))}, ${px(glyph.fromY)}, 0)`;
        if (glyph.leaveIndex !== null) glyph.node.style.opacity = String(leavingOpacity(at, glyph.leaveIndex, pace));
      }
      if (!comNode) return;
      comNode.style.transition = "none";
      comNode.style.opacity = String(comOpacity(at, widths.length, pace));
    };

    const settle = () => {
      running = false;
      cancelFrame(raf);
      wordmarkIntroPlayed = true;
      root.removeAttribute("data-wordmark-play");
      root.removeAttribute("data-wordmark-go");
      root.removeAttribute("data-wordmark-measured");
      for (const glyph of placed) {
        glyph.node.style.transition = "";
        glyph.node.style.transform = "";
        glyph.node.style.opacity = "";
      }
      if (!comNode) return;
      comNode.style.transition = "";
      comNode.style.opacity = "";
    };

    const frame = (now: number) => {
      if (!running || cancelled) return;
      if (last !== 0) time += direction * Math.min(64, now - last);
      last = now;
      if (direction < 0 && time <= 0) {
        time = 0;
        direction = 1;
      }
      if (direction > 0 && time >= endTime()) {
        apply(endTime());
        settle();
        return;
      }
      apply(time);
      raf = requestFrame(frame);
    };

    const playFrom = (next: number, nextDirection: 1 | -1) => {
      time = next;
      direction = nextDirection;
      last = 0;
      running = true;
      apply(time);
      cancelFrame(raf);
      raf = requestFrame(frame);
    };

    const ensureLayer = () => {
      if (comNode) {
        comNode.style.transition = "none";
        comNode.style.opacity = "1";
      }
      if (!root.hasAttribute("data-wordmark-play")) root.setAttribute("data-wordmark-play", "");
      if (!root.hasAttribute("data-wordmark-measured") || placed.length === 0) {
        root.removeAttribute("data-wordmark-measured");
        const measured = measureWordmark(play, mark, root);
        if (!isElement(measured)) return false;
        comNode = measured;
        pace = readPace(play);
        widths = leaveWidths(play);
        const anchorS = play.querySelector("[data-slot='s']");
        shift = isElement(anchorS)
          ? cssNumber(anchorS.style.getPropertyValue("--to-x")) - cssNumber(anchorS.style.getPropertyValue("--from-x"))
          : 0;
        placed = placedGlyphs(play, widths.length);
      }
      root.setAttribute("data-wordmark-go", "");
      return true;
    };

    const onClick = (event: MouseEvent) => {
      if (reduced() || !isPlainWordmarkClick(event)) return;
      if (!wordmarkClickStays(window.location.pathname, window.location.search, link.href, window.location.href)) return;
      event.preventDefault();
      if (!ensureLayer()) return;
      if (!running) {
        playFrom(endTime(), -1);
        return;
      }
      direction = -1;
      last = 0;
    };

    link.addEventListener("click", onClick);
    if (wordmarkIntroPlayed) {
      root.removeAttribute("data-wordmark-play");
    } else if (!reduced() && root.hasAttribute("data-wordmark-play")) {
      const ready = document.fonts?.ready ?? Promise.resolve();
      void Promise.resolve(ready).then(() => {
        if (cancelled || wordmarkIntroPlayed) return;
        if (!ensureLayer()) return;
        playFrom(0, 1);
      }, () => {
        if (cancelled || wordmarkIntroPlayed) return;
        if (!ensureLayer()) return;
        playFrom(0, 1);
      });
    }

    return () => {
      cancelled = true;
      running = false;
      cancelFrame(raf);
      link.removeEventListener("click", onClick);
      if (!wordmarkIntroPlayed) root.removeAttribute("data-wordmark-measured");
    };
  }, []);

  return (
    <>
      <WordmarkText markRef={markRef} />
      <span aria-hidden="true" className="site-shell-wordmark-play" ref={playRef}>
        <span className="site-shell-wordmark-s" data-ch="s" data-motion="slide" data-slot="s" />
        <span data-ch="p" data-i="0" data-motion="leave" />
        <span data-ch="e" data-i="1" data-motion="leave" />
        <span data-ch="n" data-i="2" data-motion="leave" />
        <span data-ch="c" data-i="3" data-motion="leave" />
        <span data-ch="e" data-i="4" data-motion="leave" />
        <span data-ch="r" data-i="5" data-motion="leave" />
        <span data-ch={"\u00a0"} data-i="5" data-motion="leave" />
        <span data-motion="slide" data-slot="nicol"><span className="site-shell-wordmark-n" data-ch="n" /><span className="site-shell-wordmark-icol" data-ch="icol" /></span>
      </span>
    </>
  );
}
