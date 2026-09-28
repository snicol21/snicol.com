"use client";

import { useSyncExternalStore } from "react";
import { themeStorageKey } from "@snicol/ui/theme";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@snicol/ui/components/ui/toggle-group";

type ThemePreference = "system" | "light" | "dark";

const THEME_EVENT = "snicol-design-theme-change";

const themeStatus = {
  system: "Display follows your system theme.",
  light: "Light theme is on.",
  dark: "Dark theme is on.",
} as const satisfies Readonly<Record<ThemePreference, string>>;

const preferenceOptions = [
  ["system", "Follow system"],
  ["light", "Use light"],
  ["dark", "Use dark"],
] as const satisfies ReadonlyArray<readonly [ThemePreference, string]>;

function isThemePreference(value: string | null): value is ThemePreference {
  return value !== null && preferenceOptions.some(([preference]) => preference === value);
}

function applyTheme(preference: ThemePreference) {
  if (preference === "system") {
    document.documentElement.removeAttribute("data-theme");
    return;
  }
  document.documentElement.setAttribute("data-theme", preference);
}

function readPreference(): ThemePreference {
  const stored = window.localStorage.getItem(themeStorageKey);
  return isThemePreference(stored) ? stored : "system";
}

function getServerPreference(): ThemePreference {
  return "system";
}

function subscribe(onStoreChange: () => void) {
  const handleStorage = () => {
    applyTheme(readPreference());
    onStoreChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(THEME_EVENT, onStoreChange);
  };
}

function setPreference(preference: ThemePreference) {
  window.localStorage.setItem(themeStorageKey, preference);
  applyTheme(preference);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function DisplayControl() {
  const preference = useSyncExternalStore(
    subscribe,
    readPreference,
    getServerPreference,
  );

  return (
    <section className="display-control" aria-labelledby="display-title">
      <div className="display-readout" aria-live="polite">
        <span className="status-dot" aria-hidden="true" />
        <div>
          <h2 id="display-title">Site display</h2>
          <p>{themeStatus[preference]}</p>
        </div>
      </div>
      <ToggleGroup
        className="display-toggle"
        type="single"
        value={preference}
        onValueChange={(value) => {
          if (isThemePreference(value)) setPreference(value);
        }}
        aria-label="Site display"
        variant="outline"
      >
        {preferenceOptions.map(([value, label]) => (
          <ToggleGroupItem key={value} value={value}>
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </section>
  );
}
