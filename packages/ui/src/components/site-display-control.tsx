"use client";

import { useSyncExternalStore } from "react";
import { themeStorageKey } from "../theme";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";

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

/**
 * The shared display toggle rendered by `SiteShell`. Consolidates the
 * preference storage, cross-tab sync, and theme-attribute logic that Home
 * and Design each implemented separately.
 */
export function SiteDisplayControl() {
  const preference = useSyncExternalStore(subscribe, readPreference, getServerPreference);

  return (
    <ToggleGroup
      className="site-shell-display"
      type="single"
      value={preference}
      onValueChange={(value) => {
        if (isDisplayPreference(value)) setPreference(value);
      }}
      aria-label="Site display"
      variant="outline"
    >
      {preferenceOptions.map(([value, label, ariaLabel]) => (
        <ToggleGroupItem key={value} value={value} aria-label={ariaLabel}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
