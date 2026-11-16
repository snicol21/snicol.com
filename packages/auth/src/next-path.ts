const fallbackPath = "/admin";

export function safeNextPath(value: string | null | undefined): string {
  if (value == null || value.length === 0 || value.length > 2048) return fallbackPath;
  if (!value.startsWith("/") || value.startsWith("//")) return fallbackPath;
  if (/[\u0000-\u001F\u007F\\]/.test(value)) return fallbackPath;
  if (/%5c|%2f%2f/i.test(value)) return fallbackPath;

  let url: URL;
  try {
    url = new URL(value, "https://snicol.local");
  } catch {
    return fallbackPath;
  }
  if (url.origin !== "https://snicol.local") return fallbackPath;
  if (url.username !== "" || url.password !== "") return fallbackPath;
  if (!url.pathname.startsWith("/") || url.pathname.startsWith("//")) return fallbackPath;
  if (url.pathname.includes("\\") || url.pathname.includes("@")) return fallbackPath;
  return `${url.pathname}${url.search}${url.hash}`;
}

export function loginRedirect(nextPath: string, error?: "invalid" | "unconfigured"): string {
  const params = new URLSearchParams();
  if (error) params.set("error", error);
  params.set("next", nextPath);
  return `/login?${params.toString()}`;
}
