import { themeBootstrapScript } from "./theme";
import { ThemeScriptSlot } from "./theme-script-slot";

type ThemeScriptGlobal = typeof globalThis & { __snicolThemeScript?: string };

/** The same constant on every request. The slot writes it into head once. */
export function ThemeBootstrap() {
  (globalThis as ThemeScriptGlobal).__snicolThemeScript = themeBootstrapScript;
  return <ThemeScriptSlot />;
}
