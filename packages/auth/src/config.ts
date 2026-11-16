import { parsePasswordHash, type PasswordHash } from "./password";

export type AuthConfig = {
  readonly passwordHash: PasswordHash;
  readonly secret: Uint8Array;
  readonly cookieDomain: string | undefined;
};

export type AuthConfigFailure =
  | "missing-password-hash"
  | "missing-secret"
  | "invalid-password-hash"
  | "invalid-secret"
  | "invalid-cookie-domain";

export type AuthConfigResult =
  | { readonly ok: true; readonly config: AuthConfig }
  | { readonly ok: false; readonly reason: AuthConfigFailure };

const domainLabel = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export function readEnvValue(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  return trimmed;
}

export function parseCookieDomain(value: string | undefined): { ok: true; domain: string | undefined } | { ok: false } {
  if (value === undefined) return { ok: true, domain: undefined };
  if (value.length > 253 || value.includes("..") || value.includes(" ")) return { ok: false };
  const host = value.startsWith(".") ? value.slice(1) : value;
  if (!domainLabel.test(host)) return { ok: false };
  return { ok: true, domain: value };
}

export function parseAuthSecret(value: string | undefined): Uint8Array | undefined {
  if (!value || value.length < 64 || value.length % 2 !== 0) return undefined;
  if (!/^[0-9a-f]+$/i.test(value)) return undefined;
  return Buffer.from(value, "hex");
}

export function readAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfigResult {
  const passwordHashText = readEnvValue(env, "SNICOL_AUTH_PASSWORD_HASH");
  const secretText = readEnvValue(env, "SNICOL_AUTH_SECRET");
  const domainText = readEnvValue(env, "SNICOL_AUTH_COOKIE_DOMAIN");
  if (!passwordHashText) return { ok: false, reason: "missing-password-hash" };
  if (!secretText) return { ok: false, reason: "missing-secret" };
  const passwordHash = parsePasswordHash(passwordHashText);
  if (!passwordHash) return { ok: false, reason: "invalid-password-hash" };
  const secret = parseAuthSecret(secretText);
  if (!secret || secret.byteLength < 32) return { ok: false, reason: "invalid-secret" };
  const domain = parseCookieDomain(domainText);
  if (!domain.ok) return { ok: false, reason: "invalid-cookie-domain" };
  return { ok: true, config: { passwordHash, secret, cookieDomain: domain.domain } };
}
