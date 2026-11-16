import { readAuthConfig } from "./config";
import { safeNextPath } from "./next-path";

export type LoginQuery = {
  next?: string | string[];
  error?: string | string[];
};

export type LoginView =
  | { readonly status: "unconfigured" }
  | { readonly status: "ready"; readonly nextPath: string }
  | { readonly status: "invalid"; readonly nextPath: string };

function firstString(value: string | string[] | undefined): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    const first = value[0];
    return typeof first === "string" ? first : null;
  }
  return null;
}

export function loginView(query: LoginQuery): LoginView {
  if (!readAuthConfig().ok) return { status: "unconfigured" };
  const nextPath = safeNextPath(firstString(query.next));
  if (firstString(query.error) === "invalid") return { status: "invalid", nextPath };
  return { status: "ready", nextPath };
}

export function signedInDestination(query: LoginQuery, signedIn: boolean): string | undefined {
  if (!signedIn) return undefined;
  const nextPath = safeNextPath(firstString(query.next));
  const url = new URL(nextPath, "https://snicol.local");
  if (url.pathname === "/login") return "/admin";
  return nextPath;
}
