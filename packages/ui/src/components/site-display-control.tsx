"use client";

import { useSyncExternalStore } from "react";
import {
  getServerSystemDark,
  getServerThemePreference,
  readSystemDark,
  readThemePreference,
  setThemePreference,
  subscribeColorScheme,
  subscribeThemePreference,
  themeAppearanceFor,
  type DisplayPreference,
} from "../theme-preference";

export type { DisplayPreference };

type ThemeAppearance = "light" | "dark";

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
  const preference = useSyncExternalStore(
    subscribeThemePreference,
    readThemePreference,
    getServerThemePreference,
  );
  const systemDark = useSyncExternalStore(subscribeColorScheme, readSystemDark, getServerSystemDark);
  const appearance = themeAppearanceFor(preference, systemDark);
  const nextAppearance: ThemeAppearance = appearance === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      className="site-shell-icon-button site-shell-theme-toggle snicol-bar"
      aria-label={nextAppearance === "dark" ? "Switch to dark theme" : "Switch to light theme"}
      onClick={() => setThemePreference(nextAppearance)}
    >
      <ThemeMark appearance={appearance} />
    </button>
  );
}
