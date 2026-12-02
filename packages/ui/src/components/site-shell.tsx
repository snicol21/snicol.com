"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { bindSignOutCacheClear, registerSiteServiceWorker } from "../pwa";
import {
  backTarget,
  initialInAppDepth,
  navigationBack,
  readInAppDepth,
  showsBackControl,
  stateWithDepth,
  type SiteSection,
} from "../site-routes";
import { SiteBackdrop } from "./site-backdrop";
import { SiteDisplayControl } from "./site-display-control";
import { SiteFooter } from "./site-footer";
import { SiteMenu } from "./site-menu";
import { SiteNav } from "./site-nav";
import { useSiteSession, type SiteSession } from "./site-session";
import { wordmarkLabel } from "./wordmark";
import { WordmarkIntro } from "./wordmark-intro";

export type { SiteSession };

export type SiteShellProps = {
  activeSection?: SiteSection;
  children: ReactNode;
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

export const backNavigation = {
  back(): void {
    window.history.back();
  },
  assign(href: string): void {
    window.location.assign(href);
  },
};

function referrerOrigin(): string | null {
  if (document.referrer.length === 0) return null;
  try {
    return new URL(document.referrer).origin;
  } catch {
    return null;
  }
}

function stampDepth(depth: number) {
  window.history.replaceState(stateWithDepth(window.history.state, depth), "");
}

function SiteBack({ pathname, depth }: { readonly pathname: string; readonly depth: RefObject<number> }) {
  return (
    <button
      aria-label="Back"
      className="site-shell-back snicol-bar"
      type="button"
      onClick={() => {
        const target = backTarget({
          pathname,
          history: {
            inAppDepth: depth.current,
            navigation: navigationBack(Reflect.get(window, "navigation")),
            origin: window.location.origin,
          },
        });
        if (target.kind === "history") {
          backNavigation.back();
          return;
        }
        backNavigation.assign(target.href);
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 16 16">
        <path
          d="M10 3.5 5.5 8 10 12.5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
        />
      </svg>
    </button>
  );
}

export function SiteShell({
  activeSection,
  children,
  footer = true,
  session = { kind: "known", signedIn: false },
  pathname,
}: SiteShellProps) {
  const signedIn = useSiteSession(session);
  const barRef = useRef<HTMLElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const depthRef = useRef(0);
  const lengthRef = useRef(0);
  const poppedRef = useRef(false);
  const sawPathRef = useRef(false);
  useFrostedBar(barRef, sentinelRef);
  useEffect(() => {
    const onPop = () => {
      poppedRef.current = true;
      depthRef.current = readInAppDepth(window.history.state) ?? 0;
    };
    window.addEventListener("popstate", onPop);
    const existing = readInAppDepth(window.history.state);
    const depth =
      existing ??
      initialInAppDepth({
        referrerOrigin: referrerOrigin(),
        origin: window.location.origin,
        historyLength: window.history.length,
      });
    if (existing === null) stampDepth(depth);
    depthRef.current = depth;
    lengthRef.current = window.history.length;
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (!sawPathRef.current) {
      sawPathRef.current = true;
      return;
    }
    if (poppedRef.current) {
      poppedRef.current = false;
      depthRef.current = readInAppDepth(window.history.state) ?? 0;
      lengthRef.current = window.history.length;
      return;
    }
    const length = window.history.length;
    const pushed = length > lengthRef.current;
    lengthRef.current = length;
    const stamped = readInAppDepth(window.history.state);
    if (!pushed) {
      const depth = stamped ?? depthRef.current;
      if (stamped === null) stampDepth(depth);
      depthRef.current = depth;
      return;
    }
    const depth = depthRef.current + 1;
    stampDepth(depth);
    depthRef.current = depth;
  }, [pathname]);
  useEffect(() => {
    registerSiteServiceWorker();
    return bindSignOutCacheClear();
  }, []);

  return (
    <div className="site-shell">
      <div aria-hidden="true" className="site-shell-sentinel" ref={sentinelRef} />
      <SiteBackdrop place="sky" />
      <header className="site-shell-bar" ref={barRef}>
        <div className="site-frame">
          <div className="site-shell-brand">
            {showsBackControl(pathname) ? (
              <SiteBack pathname={pathname} depth={depthRef} />
            ) : null}
            <SiteWordmark />
          </div>
          <SiteNav activeSection={activeSection} />
          <div className="site-shell-tools">
            <SiteDisplayControl />
            <SiteMenu activeSection={activeSection} pathname={pathname} signedIn={signedIn} />
          </div>
        </div>
      </header>
      <div className="site-shell-main">
        <div className="site-frame">{children}</div>
      </div>
      {footer ? <SiteFooter activeSection={activeSection} pathname={pathname} signedIn={signedIn} /> : null}
      {footer ? <SiteBackdrop place="ground" /> : null}
    </div>
  );
}
