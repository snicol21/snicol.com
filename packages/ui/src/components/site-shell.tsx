"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  pendingActivation,
  pendingDelayMs,
  pendingFrameCapMs,
  pendingLabel,
  pendingMinVisibleMs,
  pendingSafetyMs,
  pendingTarget,
  type PendingLocation,
} from "../navigation-pending";
import { bindSignOutCacheClear, registerSiteServiceWorker } from "../pwa";
import {
  backStallMs,
  backTarget,
  historyBackHide,
  historyBackPop,
  historyBackStall,
  initialInAppDepth,
  navigationBack,
  parentPath,
  readInAppDepth,
  showsBackControl,
  showsStandaloneBack,
  startHistoryBack,
  stateWithDepth,
  type HistoryBackFlight,
  type HistoryBackStep,
  type SiteSection,
} from "../site-routes";
import { SiteBackdrop } from "./site-backdrop";
import { SiteDisplayControl } from "./site-display-control";
import { SiteFooter } from "./site-footer";
import { SiteMenu } from "./site-menu";
import { SiteNav } from "./site-nav";
import { SiteSignedInProvider, useSiteSession, type SiteSession } from "./site-session";
import { showsToTop } from "../to-top";
import { ToTop } from "./to-top";
import { wordmarkLabel } from "./wordmark";
import { WordmarkIntro } from "./wordmark-intro";

export type { SiteSession };

export type SiteShellProps = {
  activeSection?: SiteSection;
  children: ReactNode;
  /**
   * "known" is a server check on a private screen. "discover" asks same-origin GET /api/session.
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

    // One layout read, for the first paint only. The observer owns every later change.
    update();
    // Two frames so the first scroll state paints before the fade exists. A reflow read is stripped in production.
    let armFrame = requestAnimationFrame(() => {
      armFrame = requestAnimationFrame(() => {
        bar.dataset.frostReady = "true";
      });
    });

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
    if (!observer) window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(armFrame);
      delete bar.dataset.frostReady;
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

type PendingSession = {
  readonly anchor: HTMLAnchorElement;
  readonly menuButton: HTMLElement | null;
  shownAt: number | null;
  timers: number[];
};

type PendingHold = {
  readonly anchor: HTMLAnchorElement;
  frame: number;
  timer: number;
};

function menuButtonFor(anchor: HTMLAnchorElement): HTMLElement | null {
  const menu = anchor.closest(".site-shell-menu");
  if (!menu) return null;
  const shell = menu.closest(".site-shell") ?? menu.ownerDocument;
  const button = shell.querySelector(".site-shell-menu-button");
  return button instanceof HTMLElement ? button : null;
}

function markPending(node: HTMLElement, name: string) {
  node.setAttribute(name, "true");
  if (name === "data-pending") node.setAttribute("aria-busy", "true");
}

function clearPending(node: HTMLElement, name: string) {
  node.removeAttribute(name);
  if (name === "data-pending") node.removeAttribute("aria-busy");
}

function pendingLocation(location: Location): PendingLocation {
  return { origin: location.origin, pathname: location.pathname, search: location.search };
}

function viewTransitionFinished(doc: Document): Promise<unknown> | undefined {
  const transition: unknown = Reflect.get(doc, "activeViewTransition");
  if (typeof transition !== "object" || transition === null) return undefined;
  const finished: unknown = Reflect.get(transition, "finished");
  return finished instanceof Promise ? finished : undefined;
}

function stopPending(session: PendingSession) {
  for (const timer of session.timers) window.clearTimeout(timer);
  session.timers.length = 0;
  clearPending(session.anchor, "data-pending");
  clearPending(session.anchor, "data-ack");
  if (session.menuButton) {
    clearPending(session.menuButton, "data-pending");
    clearPending(session.menuButton, "data-ack");
  }
  document.documentElement.removeAttribute("data-navigating");
}

function useNavigationPending(pathname: string | undefined) {
  const statusRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<PendingSession | null>(null);
  const holdRef = useRef<PendingHold | null>(null);
  const startTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(false);
  const skipPathRef = useRef(true);

  const apiRef = useRef({
    onClick(_event: Event) {},
    onPageShow(_event: Event) {},
    onVisible() {},
    onPathname() {},
    dispose() {},
  });

  const writeStatus = (text: string) => {
    if (statusRef.current) statusRef.current.textContent = text;
  };

  const dropStart = () => {
    if (startTimerRef.current === null) return;
    window.clearTimeout(startTimerRef.current);
    startTimerRef.current = null;
  };

  const end = (session: PendingSession) => {
    if (sessionRef.current !== session) return;
    stopPending(session);
    sessionRef.current = null;
    writeStatus("");
  };

  const release = () => {
    dropStart();
    const session = sessionRef.current;
    if (session) end(session);
    else writeStatus("");
  };

  const finishHold = (replay: boolean) => {
    const hold = holdRef.current;
    if (!hold) return;
    holdRef.current = null;
    cancelAnimationFrame(hold.frame);
    window.clearTimeout(hold.timer);
    if (replay && hold.anchor.isConnected) hold.anchor.click();
  };

  apiRef.current = {
    onClick(event: Event) {
      if (holdRef.current !== null) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      const anchor = pendingTarget(event, pendingLocation(window.location));
      if (!anchor) return;
      if (event.isTrusted === true) {
        const menuButton = menuButtonFor(anchor);
        markPending(anchor, "data-ack");
        if (menuButton) markPending(menuButton, "data-ack");
        event.preventDefault();
        event.stopImmediatePropagation();
        const hold: PendingHold = { anchor, frame: 0, timer: 0 };
        holdRef.current = hold;
        hold.frame = requestAnimationFrame(() => finishHold(true));
        hold.timer = window.setTimeout(() => finishHold(true), pendingFrameCapMs);
        return;
      }
      const previous = sessionRef.current;
      if (previous) end(previous);
      dropStart();
      const session: PendingSession = { anchor, menuButton: menuButtonFor(anchor), shownAt: null, timers: [] };
      sessionRef.current = session;
      markPending(anchor, "data-ack");
      if (session.menuButton) markPending(session.menuButton, "data-ack");
      startTimerRef.current = window.setTimeout(() => {
        startTimerRef.current = null;
        if (sessionRef.current !== session || !mountedRef.current || !anchor.isConnected) {
          if (sessionRef.current === session) end(session);
          return;
        }
        if (pendingActivation(event.defaultPrevented, anchor, pendingLocation(window.location)) === "ignore") {
          end(session);
          return;
        }
        session.timers.push(
          window.setTimeout(() => {
            if (sessionRef.current !== session || !anchor.isConnected) return;
            session.shownAt = Date.now();
            markPending(anchor, "data-pending");
            if (session.menuButton) markPending(session.menuButton, "data-pending");
            document.documentElement.setAttribute("data-navigating", "true");
            writeStatus(`Loading ${pendingLabel(anchor)}`);
          }, pendingDelayMs),
          window.setTimeout(() => end(session), pendingSafetyMs),
        );
      }, 0);
    },
    onPageShow(event: Event) {
      if (Reflect.get(event, "persisted") !== true) return;
      release();
    },
    onVisible() {
      if (document.visibilityState !== "visible") return;
      if (sessionRef.current === null && startTimerRef.current === null) return;
      release();
    },
    onPathname() {
      dropStart();
      document.documentElement.removeAttribute("data-navigating");
      const session = sessionRef.current;
      if (!session) return;
      if (session.shownAt === null) {
        end(session);
        return;
      }
      const wait = Math.max(0, pendingMinVisibleMs - (Date.now() - session.shownAt));
      session.timers.push(
        window.setTimeout(() => {
          if (sessionRef.current !== session) return;
          const finished = viewTransitionFinished(document);
          if (!finished) {
            end(session);
            return;
          }
          void finished.then(
            () => end(session),
            () => end(session),
          );
        }, wait),
      );
    },
    dispose() {
      finishHold(false);
      dropStart();
      const session = sessionRef.current;
      if (session) end(session);
    },
  };

  useEffect(() => {
    mountedRef.current = true;
    const onClick = (event: Event) => {
      apiRef.current.onClick(event);
    };
    const onPageShow = (event: Event) => {
      apiRef.current.onPageShow(event);
    };
    const onVisible = () => {
      apiRef.current.onVisible();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      mountedRef.current = false;
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
      apiRef.current.dispose();
    };
  }, []);

  useEffect(() => {
    if (skipPathRef.current) {
      skipPathRef.current = false;
      return;
    }
    apiRef.current.onPathname();
  }, [pathname]);

  return statusRef;
}

export const backNavigation = {
  go(delta: number): void {
    window.history.go(delta);
  },
  assign(href: string): void {
    window.location.assign(href);
  },
  later(run: () => void): () => void {
    const id = window.setTimeout(run, backStallMs);
    return () => window.clearTimeout(id);
  },
};

function locationPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}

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

function SiteBack({ onBack }: { readonly onBack: () => void }) {
  return (
    <button aria-label="Back" className="site-shell-back snicol-bar" type="button" onClick={onBack}>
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

function footerIsOutsideViewport(footer: HTMLElement): boolean {
  const rect = footer.getBoundingClientRect();
  return rect.bottom <= 0 || rect.top >= window.innerHeight;
}

/**
 * The menu fills as soon as the session is known. A footer that is already on
 * screen waits for the first tap or key, so the link row can grow inside the
 * input window and the signed-out footer does not jump on its own. A footer
 * that is fully outside the viewport fills immediately.
 */
function useQuietFooterSession(active: boolean, enabled: boolean): boolean {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (!active) {
      setShown(false);
      return;
    }
    const footer = document.querySelector(".site-footer");
    if (!(footer instanceof HTMLElement) || footerIsOutsideViewport(footer)) {
      setShown(true);
      return;
    }
    let frame = 0;
    const reveal = () => setShown(true);
    const onInput = () => reveal();
    const onScroll = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        if (!footerIsOutsideViewport(footer)) return;
        reveal();
      });
    };
    window.addEventListener("pointerdown", onInput);
    window.addEventListener("keydown", onInput);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onInput);
      window.removeEventListener("keydown", onInput);
      window.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, [active, enabled]);

  return enabled ? shown : active;
}

export function SiteShell({
  activeSection,
  children,
  footer = true,
  session = { kind: "known", signedIn: false },
  pathname,
}: SiteShellProps) {
  const signedIn = useSiteSession(session, pathname ?? "");
  const footerSignedIn = useQuietFooterSession(signedIn, session.kind === "discover");
  const barRef = useRef<HTMLElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const depthRef = useRef(0);
  const lengthRef = useRef(0);
  const poppedRef = useRef(false);
  const sawPathRef = useRef(false);
  const flightRef = useRef<HistoryBackFlight | null>(null);
  const stopBackRef = useRef<(() => void) | null>(null);
  const pendingStatusRef = useNavigationPending(pathname);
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
  useEffect(() => {
    return () => {
      stopBackRef.current?.();
      stopBackRef.current = null;
      flightRef.current = null;
    };
  }, []);

  function releaseBack() {
    const stop = stopBackRef.current;
    stopBackRef.current = null;
    stop?.();
  }

  function applyBack(steps: readonly HistoryBackStep[]) {
    for (const step of steps) {
      switch (step.kind) {
        case "stop":
          releaseBack();
          break;
        case "wait":
          armBack();
          break;
        case "traverse":
          backNavigation.go(step.delta);
          break;
        case "assign":
          backNavigation.assign(step.href);
          break;
        default: {
          const _exhaustive: never = step;
          return _exhaustive;
        }
      }
    }
  }

  function armBack() {
    releaseBack();
    const cancelTimer = backNavigation.later(() => {
      const current = flightRef.current;
      if (!current) return;
      const stalled = historyBackStall(current);
      flightRef.current = stalled.flight;
      applyBack(stalled.steps);
    });
    const onPop = () => {
      const current = flightRef.current;
      if (!current) return;
      const next = historyBackPop(current, locationPath());
      flightRef.current = next.flight;
      applyBack(next.steps);
    };
    const onHide = () => {
      const next = historyBackHide();
      flightRef.current = next.flight;
      applyBack(next.steps);
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("pagehide", onHide);
    stopBackRef.current = () => {
      cancelTimer();
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pagehide", onHide);
    };
  }

  // One handler for the top bar and the standalone corner button, so they can never disagree.
  const goBack = (event?: { preventDefault(): void }) => {
    event?.preventDefault();
    if (flightRef.current) return;
    const target = backTarget({
      pathname: pathname ?? "/",
      history: {
        inAppDepth: depthRef.current,
        navigation: navigationBack(Reflect.get(window, "navigation")),
        origin: window.location.origin,
      },
    });
    if (target.kind === "path") {
      backNavigation.assign(target.href);
      return;
    }
    const started = startHistoryBack({
      delta: target.delta,
      startPath: locationPath(),
      fallbackHref: parentPath(pathname ?? "/"),
    });
    flightRef.current = started.flight;
    applyBack(started.steps);
  };

  return (
    <SiteSignedInProvider signedIn={signedIn}>
    <div className="site-shell" id="top" tabIndex={-1}>
      <a className="site-shell-skip" href="#main-content">
        Skip to content
      </a>
      <div aria-live="polite" className="site-shell-status" ref={pendingStatusRef} role="status" />
      <div aria-hidden="true" className="site-shell-sentinel" ref={sentinelRef} />
      <SiteBackdrop place="sky" />
      <header className="site-shell-bar" ref={barRef}>
        <div className="site-frame">
          <div className="site-shell-brand">
            {showsBackControl(pathname) ? <SiteBack onBack={goBack} /> : null}
            <SiteWordmark />
          </div>
          <SiteNav activeSection={activeSection} />
          <div className="site-shell-tools">
            <SiteDisplayControl />
            <SiteMenu activeSection={activeSection} pathname={pathname} signedIn={signedIn} />
          </div>
        </div>
      </header>
      <div aria-hidden="true" className="site-shell-frost" />
      <div className="site-shell-main" id="main-content" tabIndex={-1}>
        <div className="site-frame">{children}</div>
      </div>
      {footer ? <SiteFooter activeSection={activeSection} pathname={pathname} signedIn={footerSignedIn} /> : null}
      {footer ? <SiteBackdrop place="ground" /> : null}
      {showsToTop(pathname) || showsStandaloneBack(pathname) ? (
        <ToTop
          backHref={parentPath(pathname ?? "/")}
          onBack={showsStandaloneBack(pathname) ? goBack : undefined}
          showTop={showsToTop(pathname)}
        />
      ) : null}
    </div>
    </SiteSignedInProvider>
  );
}
