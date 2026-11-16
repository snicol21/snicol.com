"use client";

import { useSyncExternalStore } from "react";
import { themeStorageKey } from "../theme";

export type DisplayPreference = "system" | "light" | "dark";

const THEME_EVENT = "snicol-design-theme-change";
const colorSchemeQuery = "(prefers-color-scheme: dark)";

type ThemeAppearance = "light" | "dark";

const preferenceOptions = [
  ["system", "System", "Match system theme"],
  ["light", "Light", "Light theme"],
  ["dark", "Dark", "Dark theme"],
] as const satisfies ReadonlyArray<readonly [DisplayPreference, string, string]>;

function isDisplayPreference(value: string | null): value is DisplayPreference {
  return value !== null && preferenceOptions.some(([preference]) => preference === value);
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
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(THEME_EVENT, onStoreChange);
  };
}

function setPreference(preference: DisplayPreference) {
  window.localStorage.setItem(themeStorageKey, preference);
  applyPreference(preference);
  window.dispatchEvent(new Event(THEME_EVENT));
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

  return (
    <div className="site-shell-display-cluster">
      <ThemeMark appearance={appearance} />
      <div
        role="radiogroup"
        className="site-shell-display"
        aria-label="Site display"
      >
        {preferenceOptions.map(([value, label, ariaLabel]) => (
          <label key={value} className="site-shell-display-option">
            <input
              aria-label={ariaLabel}
              className="site-shell-display-input"
              checked={preference === value}
              name="site-display"
              onChange={() => setPreference(value)}
              type="radio"
              value={value}
            />
            <span className="site-shell-display-label">{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
