"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import type { SiteMenuEntry, SiteSection } from "../site-routes";
import { SiteBackdrop } from "./site-backdrop";
import { SiteDisplayControl } from "./site-display-control";
import { SiteFooter } from "./site-footer";
import { SiteMenu } from "./site-menu";
import { SiteNav } from "./site-nav";
import { useSiteSession, type SiteSession } from "./site-session";
import { wordmarkLabel } from "./wordmark";
import { WordmarkIntro } from "./wordmark-intro";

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
  /** The public site always shows the footer. The CMS editor hides it. */
  footer?: boolean;
};

function useFrostedBar(barRef: RefObject<HTMLElement | null>, sentinelRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const bar = barRef.current;
    const sentinel = sentinelRef.current;
    if (!bar || !sentinel) return;

    const update = () => {
      bar.dataset.scrolled = sentinel.getBoundingClientRect().top < 0 ? "true" : "false";
    };

    update();
    // Two frames so the first scroll state paints before the fade exists. A reflow read is stripped in production.
    let armFrame = requestAnimationFrame(() => {
      armFrame = requestAnimationFrame(() => {
        bar.dataset.frostReady = "true";
      });
    });

    let disarmFrame = 0;
    const disarmThemeFade = () => {
      bar.style.transition = "none";
      cancelAnimationFrame(disarmFrame);
      disarmFrame = requestAnimationFrame(() => {
        disarmFrame = requestAnimationFrame(() => {
          bar.style.transition = "";
        });
      });
    };
    const ThemeObserver = window.MutationObserver;
    const themeObserver = typeof ThemeObserver === "function" ? new ThemeObserver(disarmThemeFade) : undefined;
    themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const colorScheme =
      typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : undefined;
    colorScheme?.addEventListener("change", disarmThemeFade);

    const observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            ([entry]) => {
              if (!entry) return;
              bar.dataset.scrolled = entry.isIntersecting ? "false" : "true";
            },
            { threshold: 0 },
          )
        : undefined;
    observer?.observe(sentinel);
    let scrollFrame = 0;
    const onScroll = () => {
      if (scrollFrame !== 0) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        update();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", onScroll);
      themeObserver?.disconnect();
      colorScheme?.removeEventListener("change", disarmThemeFade);
      cancelAnimationFrame(armFrame);
      cancelAnimationFrame(disarmFrame);
      cancelAnimationFrame(scrollFrame);
      delete bar.dataset.frostReady;
      bar.style.transition = "";
    };
  }, [barRef, sentinelRef]);
}

function SiteWordmark() {
  return (
    <a aria-label={wordmarkLabel} className="site-shell-wordmark snicol-bar" href="/">
      <WordmarkIntro />
    </a>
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
  footer = true,
  menuItems,
  session = { kind: "known", signedIn: false },
  pathname,
}: SiteShellProps) {
  const signedIn = useSiteSession(session);
  const accountCurrent = isAdminPath(pathname);
  const barRef = useRef<HTMLElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  useFrostedBar(barRef, sentinelRef);

  return (
    <div className="site-shell">
      <div aria-hidden="true" className="site-shell-sentinel" ref={sentinelRef} />
      <SiteBackdrop place="sky" />
      <header className="site-shell-bar" ref={barRef}>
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
      {footer ? <SiteFooter activeSection={activeSection} pathname={pathname} /> : null}
      {footer ? <SiteBackdrop place="ground" /> : null}
    </div>
  );
}
