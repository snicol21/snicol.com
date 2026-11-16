"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import type { SiteMenuEntry, SiteSection } from "../site-routes";
import { SiteDisplayControl } from "./site-display-control";
import { SiteMenu } from "./site-menu";
import { SiteNav } from "./site-nav";
import { useSiteSession, type SiteSession } from "./site-session";
import { WordmarkText, wordmarkLabel } from "./wordmark";

let introFinished = false;

export type { SiteMenuEntry, SiteSession };

export type SiteShellProps = {
  activeSection?: SiteSection;
  children: ReactNode;
  /** Extra menu links, after the public routes and before Sign in or Sign out. Omit private links when signed out. */
  menuItems?: readonly SiteMenuEntry[];
  /**
   * "known" is Home's server check. "discover" asks same-origin GET /api/session.
   * Omitted means signed out, which is the public bar.
   */
  session?: SiteSession;
  pathname?: string;
};

function WordmarkIntro() {
  return (
    <span className="site-shell-wordmark-intro" aria-hidden="true">
      {[
        <span key="s" className="site-shell-wordmark-intro-pair site-shell-wordmark-intro-s"><span className="site-shell-wordmark-intro-lower">s</span><span className="site-shell-wordmark-intro-upper">S</span></span>,
        <span key="p" className="site-shell-wordmark-intro-collapse"><span>{"pencer\u00a0"}</span></span>,
        <span key="n" className="site-shell-wordmark-intro-pair site-shell-wordmark-intro-n"><span className="site-shell-wordmark-intro-lower">n</span><span className="site-shell-wordmark-intro-upper">N</span></span>,
        <span key="i" className="site-shell-wordmark-intro-icol">icol</span>,
        <span key="c" className="site-shell-wordmark-intro-com"><span>.com</span></span>,
      ]}
    </span>
  );
}

function collapsePastDelay(collapse: HTMLElement) {
  return collapse.getAnimations().some((animation) => {
    const effect = animation.effect;
    const delay = effect && "getComputedTiming" in effect ? Number(effect.getComputedTiming().delay) || 0 : 0;
    return Number(animation.currentTime) > delay;
  });
}

function measureIntro(slot: HTMLElement) {
  const bar = slot.closest<HTMLElement>(".site-shell-bar");
  const mark = slot.querySelector<HTMLElement>(".site-shell-wordmark");
  const intro = slot.querySelector<HTMLElement>(".site-shell-wordmark-intro");
  const collapse = slot.querySelector<HTMLElement>(".site-shell-wordmark-intro-collapse");
  const pencer = slot.querySelector<HTMLElement>(".site-shell-wordmark-intro-collapse > span");
  const com = slot.querySelector<HTMLElement>(".site-shell-wordmark-intro-com > span");
  if (!bar || !mark || !intro || !collapse || !pencer || !com) return;
  if (collapsePastDelay(collapse)) return;
  const pencerWidth = pencer.offsetWidth;
  const comWidth = com.offsetWidth;
  if (pencerWidth <= 0 || comWidth <= 0) return;
  intro.style.setProperty("--snicol-intro-pencer", `${pencerWidth}px`);
  intro.style.setProperty("--snicol-intro-com", `${comWidth}px`);
  const gap = Number.parseFloat(getComputedStyle(bar).columnGap) || 0;
  const full = intro.getBoundingClientRect().width;
  const finalWidth = mark.getBoundingClientRect().width;
  const shift = Math.max(0, full - finalWidth + gap);
  bar.style.setProperty("--snicol-intro-nav-shift", `${shift}px`);
}

function SiteWordmark() {
  const slotRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!slot || document.documentElement.getAttribute("data-intro") !== "play") return;
    measureIntro(slot);
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) measureIntro(slot);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-intro") !== "play") return;
    if (introFinished) {
      root.removeAttribute("data-intro");
      return;
    }
    const intro = document.querySelector(".site-shell-wordmark-intro");
    const finish = () => {
      introFinished = true;
      root.removeAttribute("data-intro");
    };
    const onEnd = (event: Event) => {
      if (event instanceof AnimationEvent && event.animationName === "snicol-intro-com") finish();
    };
    intro?.addEventListener("animationend", onEnd);
    const timer = window.setTimeout(finish, 1600);
    return () => {
      intro?.removeEventListener("animationend", onEnd);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <span className="site-shell-wordmark-slot" ref={slotRef}>
      <a className="site-shell-wordmark snicol-bar" href="/" aria-label={wordmarkLabel}>
        <WordmarkText />
      </a>
      <WordmarkIntro />
    </span>
  );
}

function isAdminPath(pathname: string | undefined): boolean {
  return pathname === "/admin" || pathname?.startsWith("/admin/") === true;
}

function AccountLink({ current, enter }: { current: boolean; enter: boolean }) {
  return (
    <a
      className="site-shell-icon-button site-shell-account snicol-bar"
      href="/admin"
      aria-label="Account"
      aria-current={current ? "page" : undefined}
      data-active={current ? "true" : undefined}
      data-enter={enter ? "true" : undefined}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="5.5" r="2.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M3.5 13.25v-.3c0-1.9 2-3.2 4.5-3.2s4.5 1.3 4.5 3.2v.3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </a>
  );
}

export function SiteShell({
  activeSection,
  children,
  menuItems,
  session = { kind: "known", signedIn: false },
  pathname,
}: SiteShellProps) {
  const signedIn = useSiteSession(session);
  const accountCurrent = isAdminPath(pathname);

  return (
    <div className="site-shell">
      <header className="site-shell-bar">
        <SiteWordmark />
        <SiteNav activeSection={activeSection} />
        <div className="site-shell-tools">
          <SiteDisplayControl />
          {signedIn ? <AccountLink current={accountCurrent} enter={session.kind === "discover"} /> : null}
          <SiteMenu activeSection={activeSection} menuItems={menuItems} signedIn={signedIn} />
        </div>
      </header>
      {children}
    </div>
  );
}
