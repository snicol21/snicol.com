"use client";

import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";

type ThemeScriptGlobal = typeof globalThis & { __snicolThemeScript?: string };

/**
 * One head insertion during server render. The text stays on the server global,
 * so it is not a client prop and not part of this module.
 */
export function ThemeScriptSlot() {
  const sent = useRef(false);
  useServerInsertedHTML(() => {
    if (sent.current) return null;
    const html = (globalThis as ThemeScriptGlobal).__snicolThemeScript;
    if (!html) return null;
    sent.current = true;
    return <script dangerouslySetInnerHTML={{ __html: html }} />;
  });
  return null;
}
