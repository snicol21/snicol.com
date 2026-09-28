"use client";

import { useSyncExternalStore } from "react";
import { themeStorageKey } from "../theme";

export type DisplayPreference = "system" | "light" | "dark";

const THEME_EVENT = "snicol-design-theme-change";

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

export function SiteDisplayControl() {
  const preference = useSyncExternalStore(subscribe, readPreference, getServerPreference);

  return (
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
  );
}
