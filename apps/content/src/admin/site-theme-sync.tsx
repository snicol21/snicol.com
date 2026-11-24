"use client";

import { useTheme } from "@payloadcms/ui";
import { themeChangeEvent, themeStorageKey } from "@snicol/ui/theme";
import { useEffect, useRef, type ReactNode } from "react";
import {
  payloadChoiceForPreference,
  preferenceForPayloadChoice,
  sitePreferenceFromStored,
  type PayloadChoice,
  type SitePreference,
} from "./theme-choice";

const colorSchemeQuery = "(prefers-color-scheme: dark)";

function readPreference(): SitePreference {
  return sitePreferenceFromStored(window.localStorage.getItem(themeStorageKey));
}

function currentChoice(autoMode: boolean, theme: "light" | "dark"): PayloadChoice | undefined {
  if (autoMode !== true && autoMode !== false) return undefined;
  return autoMode ? "auto" : theme;
}

function selectTheme(setTheme: (theme: "light" | "dark") => void, choice: PayloadChoice) {
  if (choice === "light" || choice === "dark") {
    setTheme(choice);
    return;
  }
  // Payload 3.94.1 accepts "auto" and clears the theme cookie. The published type omits it.
  Reflect.apply(setTheme, undefined, ["auto"]);
}

function systemTheme(): "light" | "dark" {
  return window.matchMedia(colorSchemeQuery).matches ? "dark" : "light";
}

export function SiteThemeSync({ children }: { children?: ReactNode }) {
  const { autoMode, setTheme, theme } = useTheme();
  const autoModeRef = useRef(autoMode);
  const themeRef = useRef(theme);
  const setThemeRef = useRef(setTheme);
  const expecting = useRef<PayloadChoice | null>(null);

  useEffect(() => {
    autoModeRef.current = autoMode;
    themeRef.current = theme;
    setThemeRef.current = setTheme;
  }, [autoMode, setTheme, theme]);

  useEffect(() => {
    const applySite = (force: boolean) => {
      const next = payloadChoiceForPreference(readPreference());
      const current = currentChoice(autoModeRef.current, themeRef.current);
      if (!force && current === next) return;
      expecting.current = next;
      selectTheme(setThemeRef.current, next);
    };

    applySite(false);

    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== themeStorageKey) return;
      applySite(false);
    };
    const onThemeEvent = () => {
      applySite(false);
    };
    const onScheme = () => {
      if (readPreference() !== "system") return;
      const current = currentChoice(autoModeRef.current, themeRef.current);
      if (current === "auto" && themeRef.current === systemTheme()) {
        selectTheme(setThemeRef.current, "auto");
        return;
      }
      applySite(true);
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(themeChangeEvent, onThemeEvent);
    const media = window.matchMedia(colorSchemeQuery);
    media.addEventListener("change", onScheme);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(themeChangeEvent, onThemeEvent);
      media.removeEventListener("change", onScheme);
    };
  }, []);

  useEffect(() => {
    const current = currentChoice(autoMode, theme);
    if (current === undefined) return;
    if (expecting.current !== null) {
      if (current !== expecting.current) return;
      expecting.current = null;
      return;
    }
    const preference = preferenceForPayloadChoice(current);
    if (readPreference() === preference) return;
    window.localStorage.setItem(themeStorageKey, preference);
    window.dispatchEvent(new Event(themeChangeEvent));
  }, [autoMode, theme]);

  return children ?? null;
}
