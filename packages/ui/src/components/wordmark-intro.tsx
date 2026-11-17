"use client";

import { useLayoutEffect, useRef } from "react";
import { WordmarkText } from "./wordmark";

const leavingLetters = ["p", "e", "n", "c", "e", "r"] as const;

type WordmarkSlot = "s" | "n" | "icol";

let wordmarkIntroPlayed = false;

function isSlot(value: string | undefined): value is WordmarkSlot {
  return value === "s" || value === "n" || value === "icol";
}

function isElement(value: unknown): value is HTMLElement {
  return value instanceof HTMLElement;
}

function px(value: number): string {
  return `${Math.round(value * 100) / 100}px`;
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
  const com = play.querySelector("[data-motion='com']");
  const targets = {
    s: mark.querySelector(".site-shell-wordmark-s"),
    n: mark.querySelector(".site-shell-wordmark-n"),
    icol: mark.querySelector(".site-shell-wordmark-icol"),
    com: mark.querySelector(".site-shell-wordmark-com"),
  };
  if (
    !isElement(com) ||
    !isElement(targets.s) ||
    !isElement(targets.n) ||
    !isElement(targets.icol) ||
    !isElement(targets.com)
  ) {
    return null;
  }

  const origin = play.getBoundingClientRect();
  const moving = [...slides, ...leaves];
  const playRight = Math.max(...moving.map((node) => node.getBoundingClientRect().right));
  const overflow = Math.max(0, playRight - mark.getBoundingClientRect().right);
  const shift = Math.min(overflow, Math.max(0, origin.left - 8));
  const toX: Record<WordmarkSlot, number> = {
    s: localLeft(targets.s, origin.left),
    n: localLeft(targets.n, origin.left),
    icol: localLeft(targets.icol, origin.left),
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
  com.style.setProperty("--to-x", px(localLeft(targets.com, origin.left)));
  com.style.setProperty("--from-y", px(localTop(targets.com, origin.top)));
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
      timer = window.setTimeout(finish, 1400);
      frame = window.requestAnimationFrame(() => {
        if (!cancelled) root.setAttribute("data-wordmark-go", "");
      });
    };

    const ready = document.fonts?.ready ?? Promise.resolve();
    void Promise.resolve(ready).then(start, start);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      comNode?.removeEventListener("transitionend", onEnd);
    };
  }, []);

  return (
    <>
      <WordmarkText markRef={markRef} />
      <span aria-hidden="true" className="site-shell-wordmark-play" ref={playRef}>
        <span className="site-shell-wordmark-slot site-shell-wordmark-s" data-motion="slide" data-slot="s">
          <span data-case="upper" data-ch="S" />
          <span data-case="lower" data-ch="s" />
        </span>
        {leavingLetters.map((letter, index) => (
          <span data-ch={letter} data-motion="leave" key={`${letter}-${index}`} />
        ))}
        <span data-ch={"\u00a0"} data-motion="leave" />
        <span className="site-shell-wordmark-slot site-shell-wordmark-n" data-motion="slide" data-slot="n">
          <span data-case="upper" data-ch="N" />
          <span data-case="lower" data-ch="n" />
        </span>
        <span className="site-shell-wordmark-icol" data-ch="icol" data-motion="slide" data-slot="icol" />
        <span className="site-shell-wordmark-com site-shell-wordmark-com-play" data-ch=".com" data-motion="com" />
      </span>
    </>
  );
}
