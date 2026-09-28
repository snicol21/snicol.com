"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ToggleGroup, ToggleGroupItem } from "@snicol/ui/components/ui/toggle-group";
import { themeStorageKey } from "@snicol/ui/theme";

type ThemePreference = "light" | "dark" | "system";

const THEME_EVENT = "snicol-design-theme-change";

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function applyTheme(preference: ThemePreference) {
  const root = document.documentElement;
  if (preference === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", preference);
  }
}

function readPreference(): ThemePreference {
  const stored = window.localStorage.getItem(themeStorageKey);
  return isThemePreference(stored) ? stored : "system";
}

function getServerPreference(): ThemePreference {
  return "system";
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(THEME_EVENT, onStoreChange);
  };
}

function setPreference(value: ThemePreference) {
  window.localStorage.setItem(themeStorageKey, value);
  applyTheme(value);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function ThemeToggle() {
  const preference = useSyncExternalStore(subscribe, readPreference, getServerPreference);

  useEffect(() => {
    applyTheme(preference);
  }, [preference]);

  return (
    <ToggleGroup
      type="single"
      value={preference}
      onValueChange={(value) => {
        if (!isThemePreference(value)) return;
        setPreference(value);
      }}
      aria-label="Theme"
      variant="outline"
    >
      <ToggleGroupItem value="light" aria-label="Light theme">
        Light
      </ToggleGroupItem>
      <ToggleGroupItem value="system" aria-label="Match system theme">
        System
      </ToggleGroupItem>
      <ToggleGroupItem value="dark" aria-label="Dark theme">
        Dark
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
