"use client";

import { useEffect, useState } from "react";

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

export function useSiteSession(session: SiteSession): boolean {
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
        if (active) setDiscovered(false);
      }
    };

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [session.kind]);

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
