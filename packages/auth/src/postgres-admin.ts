import { hashPassword } from "./password";
import { isAuthRole, parseMemberGrants, type AuthRole, type MemberGrantSection } from "./grants";
import { postgresAuthConfigured, withAuthClient } from "./postgres-sessions";
import { ownerEmail } from "./db-session";

export type AdminUserRecord = {
  readonly id: string;
  readonly display_name: string;
  readonly email: string;
  readonly role: AuthRole;
  readonly active: boolean;
  readonly created_at: string;
  readonly grants: readonly string[];
  readonly session_count: number;
  readonly passkey_count: number;
  readonly totp_count: number;
};

export type AdminWriteResult =
  | { readonly ok: true; readonly user: AdminUserRecord }
  | { readonly ok: false; readonly status: 400 | 404 | 409 | 503; readonly error: string };

const emailLimit = 254;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asIso(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  if (typeof value === "string" && value.length > 0) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return undefined;
}

function asCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return 0;
}

function grantsFrom(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0 && item !== "admin");
}

export function normalizeEmail(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > emailLimit) return undefined;
  if (!emailPattern.test(email)) return undefined;
  return email;
}

export function isUserId(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function asAdminUser(row: Record<string, unknown>): AdminUserRecord | undefined {
  const id = asString(row.id);
  const displayName = asString(row.display_name);
  const email = normalizeEmail(row.email);
  const role = isAuthRole(row.role) ? row.role : undefined;
  const createdAt = asIso(row.created_at);
  if (!id || !displayName || !email || !role || !createdAt) return undefined;
  return {
    id,
    display_name: displayName,
    email,
    role,
    active: row.active === true,
    created_at: createdAt,
    grants: role === "owner" ? ["notes", "journal", "cms", "admin"] : grantsFrom(row.grants).sort(),
    session_count: asCount(row.session_count),
    passkey_count: asCount(row.passkey_count),
    totp_count: asCount(row.totp_count),
  };
}

const listSql = `
  SELECT
    u.id,
    u.display_name,
    u.email,
    u.role,
    u.active,
    u.created_at,
    COALESCE(
      array_agg(DISTINCT g.section) FILTER (WHERE g.section IS NOT NULL),
      ARRAY[]::text[]
    ) AS grants,
    COUNT(DISTINCT s.id) FILTER (
      WHERE s.revoked_at IS NULL AND s.expires_at > NOW()
    ) AS session_count,
    COUNT(DISTINCT c.id) FILTER (WHERE c.type = 'passkey') AS passkey_count,
    COUNT(DISTINCT c.id) FILTER (WHERE c.type = 'totp') AS totp_count
  FROM auth_users u
  LEFT JOIN auth_grants g ON g.user_id = u.id
  LEFT JOIN auth_sessions s ON s.user_id = u.id
  LEFT JOIN auth_credentials c ON c.user_id = u.id
`;

async function readUser(id: string, env: NodeJS.ProcessEnv): Promise<AdminUserRecord | undefined> {
  return withAuthClient(env, async (client) => {
    const result = await client.query(`${listSql} WHERE u.id = $1 GROUP BY u.id`, [id]);
    const row = result.rows[0];
    return row ? asAdminUser(row) : undefined;
  });
}

async function replaceGrants(
  client: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
  userId: string,
  grants: readonly MemberGrantSection[],
  grantedBy: string | undefined,
) {
  await client.query(`DELETE FROM auth_grants WHERE user_id = $1`, [userId]);
  for (const section of grants) {
    await client.query(`INSERT INTO auth_grants (user_id, section, granted_by) VALUES ($1, $2, $3)`, [
      userId,
      section,
      grantedBy ?? null,
    ]);
  }
}

export async function listAdminUsers(env: NodeJS.ProcessEnv = process.env): Promise<AdminUserRecord[] | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  try {
    const rows = await withAuthClient(env, async (client) => {
      const result = await client.query(`${listSql} GROUP BY u.id ORDER BY u.created_at ASC, u.email ASC`);
      return result.rows;
    });
    return (rows ?? []).flatMap((row) => {
      const user = asAdminUser(row);
      return user ? [user] : [];
    });
  } catch {
    return undefined;
  }
}

export async function createAdminMember(
  input: {
    readonly displayName: unknown;
    readonly email: unknown;
    readonly password?: unknown;
    readonly grants?: unknown;
    readonly grantedBy?: string;
  },
  env: NodeJS.ProcessEnv = process.env,
): Promise<AdminWriteResult> {
  if (!postgresAuthConfigured(env)) return { ok: false, status: 503, error: "unavailable" };
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  const email = normalizeEmail(input.email);
  const grants = parseMemberGrants(input.grants);
  if (!email || email === ownerEmail) return { ok: false, status: 400, error: "invalid-email" };
  if (displayName.length === 0 || displayName.length > 80) return { ok: false, status: 400, error: "invalid-name" };
  if (!grants) return { ok: false, status: 400, error: "invalid-grants" };
  let passwordHash: string | null = null;
  if (typeof input.password === "string" && input.password.length > 0) {
    if (input.password.length > 1024) return { ok: false, status: 400, error: "invalid-password" };
    passwordHash = await hashPassword(input.password);
  }
  try {
    const created = await withAuthClient(env, async (client) => {
      await client.query("BEGIN");
      try {
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO auth_users (email, display_name, role, password_hash, active)
           VALUES ($1, $2, 'member', $3, true)
           RETURNING id`,
          [email, displayName, passwordHash],
        );
        const id = inserted.rows[0]?.id;
        if (!id) {
          await client.query("ROLLBACK");
          return undefined;
        }
        await replaceGrants(client, id, grants, input.grantedBy);
        await client.query("COMMIT");
        return id;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    });
    if (!created) return { ok: false, status: 503, error: "unavailable" };
    const user = await readUser(created, env);
    if (!user) return { ok: false, status: 503, error: "unavailable" };
    return { ok: true, user };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("auth_users_email_unique") || message.includes("auth_users_email_lower_unique")) {
      return { ok: false, status: 409, error: "conflict" };
    }
    return { ok: false, status: 503, error: "unavailable" };
  }
}

export async function updateAdminUser(
  input: {
    readonly id: unknown;
    readonly displayName?: unknown;
    readonly email?: unknown;
    readonly active?: unknown;
    readonly password?: unknown;
    readonly grants?: unknown;
    readonly actorId?: string;
    readonly grantedBy?: string;
  },
  env: NodeJS.ProcessEnv = process.env,
): Promise<AdminWriteResult> {
  if (!postgresAuthConfigured(env)) return { ok: false, status: 503, error: "unavailable" };
  if (!isUserId(input.id)) return { ok: false, status: 400, error: "invalid-id" };
  const grants = input.grants === undefined ? undefined : parseMemberGrants(input.grants);
  if (input.grants !== undefined && !grants) return { ok: false, status: 400, error: "invalid-grants" };
  try {
    const updated = await withAuthClient(env, async (client) => {
      const current = await client.query<{ id: string; role: string; active: boolean }>(
        `SELECT id, role, active FROM auth_users WHERE id = $1 LIMIT 1`,
        [input.id],
      );
      const row = current.rows[0];
      if (!row) return { kind: "missing" as const };
      if (input.active === false && (row.role === "owner" || row.id === input.actorId)) {
        return { kind: "self-lockout" as const };
      }
      if (grants && row.role !== "member") return { kind: "owner-grants" as const };
      const displayName =
        typeof input.displayName === "string" && input.displayName.trim().length > 0
          ? input.displayName.trim()
          : undefined;
      if (displayName && displayName.length > 80) return { kind: "invalid" as const };
      let email: string | undefined;
      if (input.email !== undefined) {
        const normalized = normalizeEmail(input.email);
        if (!normalized) return { kind: "invalid-email" as const };
        if (row.role === "owner" && normalized !== ownerEmail) return { kind: "invalid-email" as const };
        email = normalized;
      }
      let passwordHash: string | undefined;
      if (typeof input.password === "string" && input.password.length > 0) {
        if (input.password.length > 1024) return { kind: "invalid" as const };
        passwordHash = await hashPassword(input.password);
      }
      await client.query("BEGIN");
      try {
        await client.query(
          `UPDATE auth_users
           SET display_name = COALESCE($2, display_name),
               email = COALESCE($3, email),
               active = COALESCE($4, active),
               password_hash = COALESCE($5, password_hash),
               updated_at = NOW()
           WHERE id = $1`,
          [
            input.id,
            displayName ?? null,
            email ?? null,
            typeof input.active === "boolean" ? input.active : null,
            passwordHash ?? null,
          ],
        );
        if (grants) await replaceGrants(client, row.id, grants, input.grantedBy);
        if (input.active === false) {
          await client.query(`UPDATE auth_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`, [
            row.id,
          ]);
        }
        await client.query("COMMIT");
        return { kind: "ok" as const, id: row.id };
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    });
    if (!updated) return { ok: false, status: 503, error: "unavailable" };
    if (updated.kind === "missing") return { ok: false, status: 404, error: "missing" };
    if (updated.kind === "self-lockout") return { ok: false, status: 400, error: "self-lockout" };
    if (updated.kind === "owner-grants") return { ok: false, status: 400, error: "invalid-grants" };
    if (updated.kind === "invalid-email") return { ok: false, status: 400, error: "invalid-email" };
    if (updated.kind === "invalid") return { ok: false, status: 400, error: "invalid" };
    const user = await readUser(updated.id, env);
    if (!user) return { ok: false, status: 503, error: "unavailable" };
    return { ok: true, user };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("auth_users_email_unique") || message.includes("auth_users_email_lower_unique")) {
      return { ok: false, status: 409, error: "conflict" };
    }
    return { ok: false, status: 503, error: "unavailable" };
  }
}

export async function revokeAdminUserSessions(
  userId: unknown,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ readonly ok: true; readonly revoked: number } | { readonly ok: false; readonly status: 400 | 404 | 503; readonly error: string }> {
  if (!postgresAuthConfigured(env)) return { ok: false, status: 503, error: "unavailable" };
  if (!isUserId(userId)) return { ok: false, status: 400, error: "invalid-id" };
  try {
    const result = await withAuthClient(env, async (client) => {
      const user = await client.query(`SELECT id FROM auth_users WHERE id = $1 LIMIT 1`, [userId]);
      if (!user.rows[0]) return undefined;
      const updated = await client.query(
        `UPDATE auth_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId],
      );
      return updated.rowCount ?? 0;
    });
    if (result === undefined) return { ok: false, status: 404, error: "missing" };
    return { ok: true, revoked: result };
  } catch {
    return { ok: false, status: 503, error: "unavailable" };
  }
}

export async function verifyUserPassword(
  input: { readonly email: string; readonly password: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ readonly email: string; readonly role: AuthRole } | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  const email = normalizeEmail(input.email);
  if (!email) return undefined;
  try {
    const row = await withAuthClient(env, async (client) => {
      const result = await client.query<{ email: string; role: string; password_hash: string | null; active: boolean }>(
        `SELECT email, role, password_hash, active FROM auth_users WHERE LOWER(email) = $1 LIMIT 1`,
        [email],
      );
      return result.rows[0];
    });
    if (!row || row.active !== true || !row.password_hash || !isAuthRole(row.role)) return undefined;
    const { parsePasswordHash, verifyPassword } = await import("./password");
    const hash = parsePasswordHash(row.password_hash);
    if (!hash) return undefined;
    if (!(await verifyPassword(input.password, hash))) return undefined;
    const storedEmail = normalizeEmail(row.email);
    if (!storedEmail) return undefined;
    return { email: storedEmail, role: row.role };
  } catch {
    return undefined;
  }
}
