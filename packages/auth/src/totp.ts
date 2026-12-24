import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { parseAuthSecret, readEnvValue } from "./config";

export const totpStepSeconds = 30;
export const totpDigits = 6;
export const totpWindow = 1;
const totpSecretBytes = 20;
const gcmIvBytes = 12;
const gcmTagBytes = 16;
const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(): string {
  return encodeBase32(randomBytes(totpSecretBytes));
}

export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += base32Alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += base32Alphabet[(value << (5 - bits)) & 31];
  return output;
}

export function decodeBase32(value: string): Buffer | undefined {
  const cleaned = value.toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  if (cleaned.length === 0 || /[^A-Z2-7]/.test(cleaned)) return undefined;
  let bits = 0;
  let buffer = 0;
  const bytes: number[] = [];
  for (const char of cleaned) {
    const index = base32Alphabet.indexOf(char);
    if (index < 0) return undefined;
    buffer = (buffer << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((buffer >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function hotp(secret: Buffer, counter: number): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", secret).update(message).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(binary % 10 ** totpDigits).padStart(totpDigits, "0");
}

export function totpCode(secretBase32: string, nowMs: number, stepOffset = 0): string | undefined {
  const secret = decodeBase32(secretBase32);
  if (!secret) return undefined;
  const counter = Math.floor(nowMs / 1000 / totpStepSeconds) + stepOffset;
  if (counter < 0) return undefined;
  return hotp(secret, counter);
}

export function verifyTotpCode(secretBase32: string, code: string, nowMs: number): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const actual = Buffer.from(code);
  for (let offset = -totpWindow; offset <= totpWindow; offset += 1) {
    const expected = totpCode(secretBase32, nowMs, offset);
    if (!expected) return false;
    const candidate = Buffer.from(expected);
    if (candidate.length === actual.length && timingSafeEqual(candidate, actual)) return true;
  }
  return false;
}

export function totpAuthUri(input: { readonly handle: string; readonly secret: string }): string {
  const label = encodeURIComponent(`snicol.com:${input.handle}`);
  const params = new URLSearchParams({
    secret: input.secret,
    issuer: "snicol.com",
    algorithm: "SHA1",
    digits: String(totpDigits),
    period: String(totpStepSeconds),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

function totpKey(env: NodeJS.ProcessEnv = process.env): Buffer | undefined {
  const secret = parseAuthSecret(readEnvValue(env, "SNICOL_AUTH_SECRET"));
  if (!secret) return undefined;
  return Buffer.from(hkdfSync("sha256", secret, "snicol-auth", "totp-aes-256-gcm", 32));
}

export function encryptTotpSecret(plainBase32: string, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const key = totpKey(env);
  if (!key) return undefined;
  const iv = randomBytes(gcmIvBytes);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainBase32, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${ciphertext.toString("base64url")}.${tag.toString("base64url")}`;
}

export function decryptTotpSecret(packed: string, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const key = totpKey(env);
  if (!key) return undefined;
  const parts = packed.split(".");
  if (parts.length !== 3) return undefined;
  const [ivText, cipherText, tagText] = parts;
  if (!ivText || !cipherText || !tagText) return undefined;
  try {
    const iv = Buffer.from(ivText, "base64url");
    const ciphertext = Buffer.from(cipherText, "base64url");
    const tag = Buffer.from(tagText, "base64url");
    if (iv.length !== gcmIvBytes || tag.length !== gcmTagBytes) return undefined;
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    return undefined;
  }
}
