"use client";

import { useLayoutEffect, useRef } from "react";
import { WordmarkText } from "./wordmark";

type WordmarkSlot = "s" | "nicol";

let wordmarkIntroPlayed = false;

function isSlot(value: string | undefined): value is WordmarkSlot {
  return value === "s" || value === "nicol";
}

function isElement(value: unknown): value is HTMLElement {
  return value instanceof HTMLElement;
}

function px(value: number): string {
  return `${Math.round(value * 100) / 100}px`;
}

function cssNumber(value: string): number {
  const amount = Number.parseFloat(value);
  return Number.isFinite(amount) ? amount : 0;
}

function cssMs(value: string): number {
  const first = value.split(",")[0]?.trim() ?? "";
  const amount = cssNumber(first);
  return first.endsWith("ms") ? amount : amount * 1000;
}

export type WordmarkPace = {
  hold: number;
  step: number;
  leave: number;
};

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

export function packOffset(time: number, widths: readonly number[], count: number, pace: WordmarkPace): number {
  let closed = 0;
  const limit = Math.min(count, widths.length);
  for (let index = 0; index < limit; index += 1) {
    const started = pace.hold + index * pace.step;
    closed += leaveProgress((time - started) / pace.leave) * (widths[index] ?? 0);
  }
  return closed;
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

function packKeyframes(
  fromX: number,
  fromY: number,
  widths: readonly number[],
  beforeCount: number,
  shift: number,
  pace: WordmarkPace,
  rise: number,
  leaveIndex: number | null,
  toX?: number,
): Keyframe[] {
  const end = pace.hold + Math.max(0, widths.length - 1) * pace.step + pace.leave;
  const frames: Keyframe[] = [];
  for (let time = 0; time <= end; time += 50) {
    const y = leaveIndex === null
      ? fromY
      : fromY - rise * leaveProgress((time - (pace.hold + leaveIndex * pace.step)) / pace.leave);
    frames.push({
      offset: end === 0 ? 1 : time / end,
      transform: `translate3d(${px(packedX(time, fromX, widths, beforeCount, shift, pace, toX))}, ${px(y)}, 0)`,
    });
  }
  const last = frames[frames.length - 1];
  if (!last || last.offset !== 1) {
    const y = leaveIndex === null ? fromY : fromY - rise;
    frames.push({
      offset: 1,
      transform: `translate3d(${px(packedX(end, fromX, widths, beforeCount, shift, pace, toX))}, ${px(y)}, 0)`,
    });
  }
  return frames;
}

function readPace(node: HTMLElement): WordmarkPace {
  const style = getComputedStyle(node);
  return {
    hold: cssMs(style.getPropertyValue("--wordmark-hold")),
    step: cssMs(style.getPropertyValue("--wordmark-step")),
    leave: cssMs(style.getPropertyValue("--wordmark-leave")),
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

function clearWordmarkPlay(root: HTMLElement) {
  wordmarkIntroPlayed = true;
  root.removeAttribute("data-wordmark-play");
  root.removeAttribute("data-wordmark-go");
  root.removeAttribute("data-wordmark-measured");
}

export function WordmarkIntro() {
  const playRef = useRef<HTMLSpanElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (wordmarkIntroPlayed) {
      root.removeAttribute("data-wordmark-play");
      return;
    }
    const play = playRef.current;
    const mark = markRef.current;
    if (!play || !mark || !root.hasAttribute("data-wordmark-play")) return;

    let cancelled = false;
    let frame = 0;
    let timer = 0;
    let comNode: HTMLElement | null = null;
    const motions: Animation[] = [];

    const finish = () => {
      if (cancelled || wordmarkIntroPlayed) return;
      clearWordmarkPlay(root);
    };
    const onEnd = (event: Event) => {
      if (!(event instanceof TransitionEvent) || event.propertyName !== "opacity" || event.target !== comNode) return;
      finish();
    };
    const start = () => {
      if (cancelled || wordmarkIntroPlayed) return;
      comNode = measureWordmark(play, mark, root);
      if (!comNode) {
        root.removeAttribute("data-wordmark-play");
        return;
      }
      play.getBoundingClientRect();
      comNode.addEventListener("transitionend", onEnd);
      frame = window.requestAnimationFrame(() => {
        if (cancelled || !comNode) return;
        const pace = readPace(play);
        const widths = leaveWidths(play);
        const rise = cssNumber(getComputedStyle(play).fontSize) * 0.32;
        const anchor = play.querySelector("[data-slot='s']");
        const shift = isElement(anchor)
          ? cssNumber(anchor.style.getPropertyValue("--to-x")) - cssNumber(anchor.style.getPropertyValue("--from-x"))
          : 0;
        const duration = pace.hold + Math.max(0, widths.length - 1) * pace.step + pace.leave;
        root.setAttribute("data-wordmark-go", "");
        const playMove = (node: HTMLElement, beforeCount: number, leaveIndex: number | null, toX?: number) => {
          const fromX = cssNumber(node.style.getPropertyValue("--from-x"));
          const fromY = cssNumber(node.style.getPropertyValue("--from-y"));
          motions.push(node.animate(
            packKeyframes(fromX, fromY, widths, beforeCount, shift, pace, rise, leaveIndex, toX),
            { duration, easing: "linear", fill: "both" },
          ));
        };
        for (const node of play.querySelectorAll("[data-motion='slide']")) {
          if (!isElement(node)) continue;
          playMove(
            node,
            node.dataset.slot === "nicol" ? widths.length : 0,
            null,
            cssNumber(node.style.getPropertyValue("--to-x")),
          );
        }
        for (const node of play.querySelectorAll("[data-motion='leave']")) {
          if (!isElement(node)) continue;
          const index = Number(node.dataset.i ?? "");
          if (!Number.isInteger(index) || index < 0) continue;
          playMove(node, index, index);
        }
        const timing = getComputedStyle(comNode);
        timer = window.setTimeout(finish, cssMs(timing.transitionDelay) + cssMs(timing.transitionDuration) + 250);
      });
    };

    const ready = document.fonts?.ready ?? Promise.resolve();
    void Promise.resolve(ready).then(start, start);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      for (const motion of motions) motion.cancel();
      comNode?.removeEventListener("transitionend", onEnd);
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
