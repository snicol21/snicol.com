import { createHash, randomBytes, scryptSync } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(resolve(dirname(fileURLToPath(import.meta.url)), "../packages/auth/package.json"));
const { Pool } = require("pg");

const ownerEmail = "spencer.nicol@gmail.com";
const sessionMaxAgeSeconds = 7 * 24 * 60 * 60;

function poolFor(databaseUrl) {
  if (!databaseUrl) throw new Error("DATABASE_URL is required to issue a session");
  return new Pool({ connectionString: databaseUrl, max: 1 });
}

export function hashPassword(password) {
  const salt = randomBytes(16);
  const digest = scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return ["snicol-scrypt-v1", 16384, 8, 1, 32, salt.toString("base64url"), digest.toString("base64url")].join("$");
}

export async function ensureOwnerPassword(databaseUrl, password) {
  const pool = poolFor(databaseUrl);
  try {
    await pool.query(
      `UPDATE auth_users SET password_hash = $1, active = true, updated_at = now()
       WHERE role = 'owner' OR LOWER(email) = $2`,
      [hashPassword(password), ownerEmail],
    );
  } finally {
    await pool.end();
  }
}

export async function issueOwnerSessionToken(databaseUrl) {
  const pool = poolFor(databaseUrl);
  try {
    const owner = await pool.query(`SELECT id FROM auth_users WHERE role = 'owner' AND active = true LIMIT 1`);
    const userId = owner.rows[0]?.id;
    if (!userId) throw new Error("owner user is missing");
    const opaque = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(opaque).digest("hex");
    const expiresAt = Math.floor(Date.now() / 1000) + sessionMaxAgeSeconds;
    await pool.query(`INSERT INTO auth_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, to_timestamp($3))`, [
      userId,
      tokenHash,
      expiresAt,
    ]);
    return `v2.${opaque}`;
  } finally {
    await pool.end();
  }
}

export function databaseUrlFromEnv(env = process.env) {
  const value = env.DATABASE_URL?.trim();
  return value && value.length > 0 ? value : undefined;
}
