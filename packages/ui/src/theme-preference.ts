import { themeChangeEvent, themeStorageKey } from "./theme";

export type DisplayPreference = "system" | "light" | "dark";

const colorSchemeQuery = "(prefers-color-scheme: dark)";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

export function isDisplayPreference(value: string | null): value is DisplayPreference {
  return value === "system" || value === "light" || value === "dark";
}

export function applyThemePreference(preference: DisplayPreference) {
  const root = document.documentElement;
  if (preference === "system") {
    root.removeAttribute("data-theme");
    return;
  }
  root.setAttribute("data-theme", preference);
}

export function readThemePreference(): DisplayPreference {
  const stored = window.localStorage.getItem(themeStorageKey);
  return isDisplayPreference(stored) ? stored : "system";
}

export function getServerThemePreference(): DisplayPreference {
  return "system";
}

export function subscribeThemePreference(onStoreChange: () => void) {
  const handleStorage = () => {
    applyThemePreference(readThemePreference());
    onStoreChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(themeChangeEvent, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(themeChangeEvent, onStoreChange);
  };
}

export function setThemePreference(preference: DisplayPreference) {
  window.localStorage.setItem(themeStorageKey, preference);
  const apply = () => {
    applyThemePreference(preference);
    window.dispatchEvent(new Event(themeChangeEvent));
  };
  const root = document.documentElement;
  const reduced =
    typeof window.matchMedia === "function" && window.matchMedia(reducedMotionQuery).matches;
  if (reduced || typeof document.startViewTransition !== "function") {
    apply();
    return;
  }
  root.setAttribute("data-theme-switch", "");
  const transition = document.startViewTransition(apply);
  void transition.finished.finally(() => root.removeAttribute("data-theme-switch"));
}

export function subscribeColorScheme(onStoreChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(colorSchemeQuery);
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

export function readSystemDark(): boolean {
  if (typeof window.matchMedia !== "function") return false;
  return window.matchMedia(colorSchemeQuery).matches;
}

export function getServerSystemDark(): boolean {
  return false;
}

export function themeAppearanceFor(
  preference: DisplayPreference,
  systemDark: boolean,
): "light" | "dark" {
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}
