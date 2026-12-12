"use client";

import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";

export type SiteSession =
  | { readonly kind: "known"; readonly signedIn: boolean }
  | { readonly kind: "discover" };

const sessionPath = "/api/session";

function isSignedInBody(value: unknown): value is { readonly signedIn: boolean } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  if (entries.length !== 1) return false;
  const entry = entries[0];
  if (!entry) return false;
  const [key, signedIn] = entry;
  return key === "signedIn" && typeof signedIn === "boolean";
}

const SignedInContext = createContext(false);

export function SiteSignedInProvider({
  signedIn,
  children,
}: {
  readonly signedIn: boolean;
  readonly children: ReactNode;
}) {
  return createElement(SignedInContext.Provider, { value: signedIn }, children);
}

export function useDiscoveredSignedIn(): boolean {
  return useContext(SignedInContext);
}

export function useSiteSession(session: SiteSession, pathname = ""): boolean {
  const [discovered, setDiscovered] = useState(false);

  useEffect(() => {
    if (session.kind !== "discover") return;
    const controller = new AbortController();
    let active = true;

    const load = async () => {
      try {
        const response = await fetch(sessionPath, {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const body: unknown = await response.json();
        if (!active || !isSignedInBody(body)) return;
        setDiscovered(body.signedIn);
      } catch {
        if (active && !controller.signal.aborted) setDiscovered(false);
      }
    };

    void load();
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      void load();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [session.kind, pathname]);

  switch (session.kind) {
    case "known":
      return session.signedIn;
    case "discover":
      return discovered;
    default: {
      const unreachable: never = session;
      return unreachable;
    }
  }
}
