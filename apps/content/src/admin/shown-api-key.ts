const tokenPrefix = "sk_live_";

export function shownApiKey(field: unknown, stored: string | null): string | null {
  if (typeof field === "string" && field.startsWith(tokenPrefix) && field.length > tokenPrefix.length) return field;
  if (stored !== null && stored.startsWith(tokenPrefix) && stored.length > tokenPrefix.length) return stored;
  return null;
}

export function apiKeySessionKey(id: number | string): string {
  return `snicol-api-key:${id}`;
}
