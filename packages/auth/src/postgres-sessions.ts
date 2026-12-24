import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { dbSessionExpiry, mintDbSessionToken, ownerEmail, sessionFromDbRow, type IssuedDbSession } from "./db-session";
import { isAuthRole, type AuthRole } from "./grants";
import type { Session } from "./session";

type AuthPool = {
  readonly url: string;
  readonly pool: Pool;
};

let cached: AuthPool | undefined;

function databaseUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const value = env.DATABASE_URL?.trim();
  return value && value.length > 0 ? value : undefined;
}

export function postgresAuthConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return databaseUrl(env) !== undefined;
}

function poolFor(env: NodeJS.ProcessEnv = process.env): Pool | undefined {
  const url = databaseUrl(env);
  if (!url) return undefined;
  if (cached?.url === url) return cached.pool;
  cached?.pool.end().catch(() => undefined);
  const pool = new Pool({ connectionString: url, max: 2 });
  cached = { url, pool };
  return pool;
}

export async function withAuthClient<T>(env: NodeJS.ProcessEnv, run: (client: PoolClient) => Promise<T>): Promise<T | undefined> {
  const pool = poolFor(env);
  if (!pool) return undefined;
  const client = await pool.connect();
  try {
    return await run(client);
  } finally {
    client.release();
  }
}

function asRole(value: unknown): AuthRole | undefined {
  return isAuthRole(value) ? value : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asDate(value: unknown): Date | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return undefined;
}

function grantsFrom(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

type SessionRow = QueryResultRow & {
  session_id: unknown;
  user_id: unknown;
  expires_at: unknown;
  revoked_at: unknown;
  email: unknown;
  role: unknown;
  active: unknown;
  grants: unknown;
};

function sessionFromRow(row: SessionRow, nowMs: number): Session | undefined {
  const sessionId = asString(row.session_id);
  const userId = asString(row.user_id);
  const email = asString(row.email);
  const role = asRole(row.role);
  const expires = asDate(row.expires_at);
  if (!sessionId || !userId || !email || !role || !expires) return undefined;
  if (row.active !== true) return undefined;
  if (row.revoked_at !== null && row.revoked_at !== undefined) return undefined;
  if (expires.getTime() <= nowMs) return undefined;
  return sessionFromDbRow({
    userId,
    email: email.toLowerCase(),
    role,
    grants: grantsFrom(row.grants),
    sessionId,
    expiresAt: Math.floor(expires.getTime() / 1000),
  });
}

const sessionLookupSql = `
  SELECT
    s.id AS session_id,
    s.user_id,
    s.expires_at,
    s.revoked_at,
    u.email,
    u.role,
    u.active,
    COALESCE(
      array_agg(g.section) FILTER (WHERE g.section IS NOT NULL),
      ARRAY[]::text[]
    ) AS grants
  FROM auth_sessions s
  JOIN auth_users u ON u.id = s.user_id
  LEFT JOIN auth_grants g ON g.user_id = u.id
  WHERE s.token_hash = $1
  GROUP BY s.id, u.id
`;

export async function lookupPostgresSession(
  tokenHash: string,
  nowMs: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Session | undefined> {
  try {
    return await withAuthClient(env, async (client) => {
      const result = await client.query<SessionRow>(sessionLookupSql, [tokenHash]);
      const row = result.rows[0];
      if (!row) return undefined;
      const session = sessionFromRow(row, nowMs);
      if (!session) return undefined;
      await client.query(`UPDATE auth_sessions SET last_seen_at = NOW() WHERE id = $1 AND revoked_at IS NULL`, [
        session.sessionId,
      ]);
      return session;
    });
  } catch {
    return undefined;
  }
}

export async function createPostgresSession(input: {
  readonly email?: string;
  readonly userId?: string;
  readonly userAgent?: string | null;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): Promise<IssuedDbSession | undefined> {
  const env = input.env ?? process.env;
  try {
    return await withAuthClient(env, async (client) => {
      const user = input.userId
        ? await client.query<{ id: string; email: string; role: string; active: boolean }>(
            `SELECT id, email, role, active FROM auth_users WHERE id = $1 LIMIT 1`,
            [input.userId],
          )
        : input.email
          ? await client.query<{ id: string; email: string; role: string; active: boolean }>(
              `SELECT id, email, role, active FROM auth_users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
              [input.email],
            )
          : await client.query<{ id: string; email: string; role: string; active: boolean }>(
              `SELECT id, email, role, active FROM auth_users WHERE role = 'owner' LIMIT 1`,
            );
      const row = user.rows[0];
      const role = asRole(row?.role);
      if (!row || row.active !== true || !role || !row.email) return undefined;
      const minted = mintDbSessionToken();
      const expiry = dbSessionExpiry(input.nowMs);
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO auth_sessions (user_id, token_hash, expires_at, user_agent)
         VALUES ($1, $2, to_timestamp($3 / 1000.0), $4)
         RETURNING id`,
        [row.id, minted.tokenHash, expiry.expiresAtMs, input.userAgent ?? null],
      );
      const sessionId = inserted.rows[0]?.id;
      if (!sessionId) return undefined;
      const grants =
        role === "owner"
          ? []
          : (
              await client.query<{ section: string }>(`SELECT section FROM auth_grants WHERE user_id = $1`, [row.id])
            ).rows.map((grant) => grant.section);
      return {
        token: minted.token,
        expiresAt: expiry.expiresAt,
        session: sessionFromDbRow({
          userId: row.id,
          email: row.email.toLowerCase(),
          role,
          grants,
          sessionId,
          expiresAt: expiry.expiresAt,
        }),
      };
    });
  } catch {
    return undefined;
  }
}

export async function revokePostgresSession(
  tokenHash: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  try {
    const updated = await withAuthClient(env, async (client) => {
      const result = await client.query(
        `UPDATE auth_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
        [tokenHash],
      );
      return (result.rowCount ?? 0) > 0;
    });
    return updated === true;
  } catch {
    return false;
  }
}

export async function readOwnerPasswordHash(env: NodeJS.ProcessEnv = process.env): Promise<string | undefined> {
  try {
    return await withAuthClient(env, async (client) => {
      const result = await client.query<{ password_hash: string | null; active: boolean }>(
        `SELECT password_hash, active FROM auth_users WHERE role = 'owner' OR LOWER(email) = $1 LIMIT 1`,
        [ownerEmail],
      );
      const row = result.rows[0];
      if (!row || row.active !== true) return undefined;
      return row.password_hash ?? undefined;
    });
  } catch {
    return undefined;
  }
}
