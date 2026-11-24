export type ShellMode = "editor" | "login" | "page";

export function shellMode(pathname: string): ShellMode {
  if (pathname === "/cms/login" || pathname.startsWith("/cms/login/")) return "login";
  if (/^\/cms\/collections\/[^/]+\/.+/.test(pathname)) return "editor";
  return "page";
}
