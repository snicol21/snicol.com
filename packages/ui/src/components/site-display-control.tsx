"use client";

import { useSyncExternalStore } from "react";
import { themeChangeEvent, themeStorageKey } from "../theme";

export type DisplayPreference = "system" | "light" | "dark";
const colorSchemeQuery = "(prefers-color-scheme: dark)";

type ThemeAppearance = "light" | "dark";

function isDisplayPreference(value: string | null): value is DisplayPreference {
  return value === "system" || value === "light" || value === "dark";
}

function applyPreference(preference: DisplayPreference) {
  const root = document.documentElement;
  if (preference === "system") {
    root.removeAttribute("data-theme");
    return;
  }
  root.setAttribute("data-theme", preference);
}

function readPreference(): DisplayPreference {
  const stored = window.localStorage.getItem(themeStorageKey);
  return isDisplayPreference(stored) ? stored : "system";
}

function getServerPreference(): DisplayPreference {
  return "system";
}

function subscribe(onStoreChange: () => void) {
  const handleStorage = () => {
    applyPreference(readPreference());
    onStoreChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(themeChangeEvent, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(themeChangeEvent, onStoreChange);
  };
}

function setPreference(preference: DisplayPreference) {
  window.localStorage.setItem(themeStorageKey, preference);
  const apply = () => {
    applyPreference(preference);
    window.dispatchEvent(new Event(themeChangeEvent));
  };
  const root = document.documentElement;
  const reduced =
    typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof document.startViewTransition !== "function") {
    apply();
    return;
  }
  root.setAttribute("data-theme-switch", "");
  const transition = document.startViewTransition(apply);
  void transition.finished.finally(() => root.removeAttribute("data-theme-switch"));
}

function subscribeColorScheme(onStoreChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(colorSchemeQuery);
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function readSystemDark(): boolean {
  if (typeof window.matchMedia !== "function") return false;
  return window.matchMedia(colorSchemeQuery).matches;
}

function getServerSystemDark(): boolean {
  return false;
}

function appearanceFor(preference: DisplayPreference, systemDark: boolean): ThemeAppearance {
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}

function ThemeMark({ appearance }: { appearance: ThemeAppearance }) {
  return (
    <span className="site-shell-theme-mark" data-appearance={appearance} aria-hidden="true">
      <span className="site-shell-theme-icon" data-icon="sun" data-shown={appearance === "light" ? "true" : "false"}>
        <svg viewBox="0 0 16 16">
          <circle cx="8" cy="8" r="2.4" fill="currentColor" />
          <path
            d="M8 1.15v1.7M8 13.15v1.7M1.15 8h1.7M13.15 8h1.7M3.05 3.05l1.2 1.2M11.75 11.75l1.2 1.2M3.05 12.95l1.2-1.2M11.75 4.25l1.2-1.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="site-shell-theme-icon" data-icon="moon" data-shown={appearance === "dark" ? "true" : "false"}>
        <svg viewBox="0 0 16 16">
          <path fill="currentColor" d="M8 1.4a4 4 0 0 0 6 6 6 6 0 1 1-6-6Z" />
        </svg>
      </span>
    </span>
  );
}

export function SiteDisplayControl() {
  const preference = useSyncExternalStore(subscribe, readPreference, getServerPreference);
  const systemDark = useSyncExternalStore(subscribeColorScheme, readSystemDark, getServerSystemDark);
  const appearance = appearanceFor(preference, systemDark);
  const nextAppearance: ThemeAppearance = appearance === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      className="site-shell-icon-button site-shell-theme-toggle snicol-bar"
      aria-label={nextAppearance === "dark" ? "Switch to dark theme" : "Switch to light theme"}
      onClick={() => setPreference(nextAppearance)}
    >
      <ThemeMark appearance={appearance} />
    </button>
  );
}
