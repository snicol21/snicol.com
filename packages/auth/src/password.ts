import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/**
 * Password hash format, version 1:
 * snicol-scrypt-v1$N$r$p$keylen$salt$dk
 *
 * N, r, p, and keylen are decimal. salt and dk are unpadded base64url.
 * Generated hashes use N=16384, r=8, p=1, keylen=32, and a 16-byte salt.
 * Verification accepts only those parameters.
 */
export const passwordHashPrefix = "snicol-scrypt-v1";

export const scryptParams = {
  N: 16384,
  r: 8,
  p: 1,
  keylen: 32,
  saltBytes: 16,
} as const;

export type PasswordHash = {
  readonly encoded: string;
  readonly salt: Buffer;
  readonly digest: Buffer;
};

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      scryptParams.keylen,
      {
        N: scryptParams.N,
        r: scryptParams.r,
        p: scryptParams.p,
        maxmem: 64 * 1024 * 1024,
      },
      (error, derived) => {
        if (error) reject(error);
        else resolve(derived);
      },
    );
  });
}

function decodePart(value: string, expectedLength: number): Buffer | undefined {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return undefined;
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length !== expectedLength) return undefined;
  return decoded;
}

export function parsePasswordHash(encoded: string): PasswordHash | undefined {
  const parts = encoded.split("$");
  if (parts.length !== 7) return undefined;
  const [prefix, nText, rText, pText, keylenText, saltText, digestText] = parts;
  if (prefix !== passwordHashPrefix) return undefined;
  if (nText !== String(scryptParams.N)) return undefined;
  if (rText !== String(scryptParams.r)) return undefined;
  if (pText !== String(scryptParams.p)) return undefined;
  if (keylenText !== String(scryptParams.keylen)) return undefined;
  const salt = saltText ? decodePart(saltText, scryptParams.saltBytes) : undefined;
  const digest = digestText ? decodePart(digestText, scryptParams.keylen) : undefined;
  if (!salt || !digest) return undefined;
  return { encoded, salt, digest };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(scryptParams.saltBytes);
  const digest = await deriveKey(password, salt);
  return [
    passwordHashPrefix,
    scryptParams.N,
    scryptParams.r,
    scryptParams.p,
    scryptParams.keylen,
    salt.toString("base64url"),
    digest.toString("base64url"),
  ].join("$");
}

export async function verifyPassword(password: string, hash: PasswordHash): Promise<boolean> {
  if (password.length === 0 || password.length > 1024) return false;
  let derived: Buffer;
  try {
    derived = await deriveKey(password, hash.salt);
  } catch {
    return false;
  }
  if (derived.length !== hash.digest.length) return false;
  return timingSafeEqual(derived, hash.digest);
}
