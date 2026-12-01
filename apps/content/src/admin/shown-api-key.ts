import { copyText } from "@snicol/ui/copy-text";

const tokenPrefix = "sk_live_";

export function shownApiKey(field: unknown, stored: string | null): string | null {
  if (typeof field === "string" && field.startsWith(tokenPrefix) && field.length > tokenPrefix.length) return field;
  if (stored !== null && stored.startsWith(tokenPrefix) && stored.length > tokenPrefix.length) return stored;
  return null;
}

export function apiKeyFromSave(input: { readonly documentId: number | string | undefined; readonly update: unknown }): string | null {
  if (typeof input.update !== "object" || input.update === null) return null;
  if (!("operation" in input.update) || input.update.operation !== "create") return null;
  if (!("entitySlug" in input.update) || input.update.entitySlug !== "api-keys") return null;
  if (!("doc" in input.update) || typeof input.update.doc !== "object" || input.update.doc === null) return null;
  const doc = input.update.doc;
  if (!("id" in doc)) return null;
  if (input.documentId !== undefined && String(doc.id) !== String(input.documentId)) return null;
  if (!("token" in doc) || typeof doc.token !== "string") return null;
  return shownApiKey(doc.token, null);
}

export function apiKeySessionKey(id: number | string): string {
  return `snicol-api-key:${id}`;
}

export async function copyApiKey(text: string): Promise<boolean> {
  return copyText(text);
}
