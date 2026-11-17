"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import type { SiteMenuEntry, SiteSection } from "../site-routes";
import { SiteBackdrop } from "./site-backdrop";
import { SiteDisplayControl } from "./site-display-control";
import { SiteFooter } from "./site-footer";
import { SiteMenu } from "./site-menu";
import { SiteNav } from "./site-nav";
import { useSiteSession, type SiteSession } from "./site-session";
import { WordmarkText, wordmarkLabel } from "./wordmark";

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

const leavingLetters = ["p", "e", "n", "c", "e", "r"] as const;

let wordmarkIntroPlayed = false;

function WordmarkIntro({ introRef }: { introRef: RefObject<HTMLSpanElement | null> }) {
  const letters = [
    <span className="site-shell-wordmark-swap site-shell-wordmark-s" key="s">
      <span data-ch="S" />
      <span data-ch="s" />
    </span>,
    ...leavingLetters.map((letter, index) => (
      <span className="site-shell-wordmark-leave" data-ch={letter} key={`${letter}-${index}`} />
    )),
    <span className="site-shell-wordmark-leave site-shell-wordmark-gap" key="gap" />,
    <span className="site-shell-wordmark-swap site-shell-wordmark-n" key="n">
      <span data-ch="N" />
      <span data-ch="n" />
    </span>,
    <span className="site-shell-wordmark-icol" data-ch="icol" key="icol" />,
    <span className="site-shell-wordmark-com site-shell-wordmark-com-play" data-ch=".com" key="com" />,
  ];

  return (
    <span aria-hidden="true" className="site-shell-wordmark-play" ref={introRef}>{letters}</span>
  );
}

function SiteWordmark() {
  const introRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (wordmarkIntroPlayed) {
      root.removeAttribute("data-wordmark-play");
      return;
    }
    const play = introRef.current;
    if (!play || !root.hasAttribute("data-wordmark-play")) return;

    const onEnd = (event: Event) => {
      if (!(event instanceof AnimationEvent) || event.animationName !== "site-shell-wordmark-com") return;
      wordmarkIntroPlayed = true;
      root.removeAttribute("data-wordmark-play");
      play.removeEventListener("animationend", onEnd);
    };
    play.addEventListener("animationend", onEnd);
    return () => play.removeEventListener("animationend", onEnd);
  }, []);

  return (
    <a aria-label={wordmarkLabel} className="site-shell-wordmark snicol-bar" href="/"><WordmarkText /><WordmarkIntro introRef={introRef} /></a>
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
      <SiteBackdrop place="sky" />
      <header className="site-shell-bar">
        <div className="site-frame">
          <SiteWordmark />
          <SiteNav activeSection={activeSection} />
          <div className="site-shell-tools">
            <SiteDisplayControl />
            {signedIn ? <AccountLink current={accountCurrent} enter={session.kind === "discover"} /> : null}
            <SiteMenu activeSection={activeSection} menuItems={menuItems} signedIn={signedIn} />
          </div>
        </div>
      </header>
      <div className="site-shell-main">
        <div className="site-frame">{children}</div>
      </div>
      <SiteFooter activeSection={activeSection} pathname={pathname} />
      <SiteBackdrop place="ground" />
    </div>
  );
}
