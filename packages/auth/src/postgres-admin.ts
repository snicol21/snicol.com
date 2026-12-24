import { hashPassword } from "./password";
import { isAuthRole, parseMemberGrants, type AuthRole, type MemberGrantSection } from "./grants";
import { postgresAuthConfigured, withAuthClient } from "./postgres-sessions";

export type AdminUserRecord = {
  readonly id: string;
  readonly handle: string;
  readonly display_name: string;
  readonly email: string | null;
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

const handlePattern = /^[a-z0-9][a-z0-9_-]{1,31}$/;
const emailLimit = 254;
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

export function normalizeHandle(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const handle = value.trim().toLowerCase();
  if (!handlePattern.test(handle)) return undefined;
  return handle;
}

export function normalizeIdentifier(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const identifier = value.trim();
  if (identifier.length === 0 || identifier.length > emailLimit) return undefined;
  return identifier;
}

export function identifierLooksLikeEmail(value: string): boolean {
  return value.includes("@");
}

export function isUserId(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function asAdminUser(row: Record<string, unknown>): AdminUserRecord | undefined {
  const id = asString(row.id);
  const handle = asString(row.handle);
  const displayName = asString(row.display_name);
  const role = isAuthRole(row.role) ? row.role : undefined;
  const createdAt = asIso(row.created_at);
  if (!id || !handle || !displayName || !role || !createdAt) return undefined;
  return {
    id,
    handle,
    display_name: displayName,
    email: typeof row.email === "string" && row.email.length > 0 ? row.email : null,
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
    u.handle,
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
      const result = await client.query(`${listSql} GROUP BY u.id ORDER BY u.created_at ASC, u.handle ASC`);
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
    readonly handle: unknown;
    readonly displayName: unknown;
    readonly email?: unknown;
    readonly password?: unknown;
    readonly grants?: unknown;
    readonly grantedBy?: string;
  },
  env: NodeJS.ProcessEnv = process.env,
): Promise<AdminWriteResult> {
  if (!postgresAuthConfigured(env)) return { ok: false, status: 503, error: "unavailable" };
  const handle = normalizeHandle(input.handle);
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  const email = typeof input.email === "string" && input.email.trim().length > 0 ? input.email.trim() : null;
  const grants = parseMemberGrants(input.grants);
  if (!handle || handle === "spencer") return { ok: false, status: 400, error: "invalid-handle" };
  if (displayName.length === 0 || displayName.length > 80) return { ok: false, status: 400, error: "invalid-name" };
  if (email && (email.length > emailLimit || !email.includes("@"))) return { ok: false, status: 400, error: "invalid-email" };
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
          `INSERT INTO auth_users (handle, email, display_name, role, password_hash, active)
           VALUES ($1, $2, $3, 'member', $4, true)
           RETURNING id`,
          [handle, email, displayName, passwordHash],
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
    if (
      message.includes("auth_users_handle_unique") ||
      message.includes("auth_users_email_unique") ||
      message.includes("auth_users_email_lower_unique")
    ) {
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
      let email: string | null | undefined;
      if (input.email === null || input.email === "") email = null;
      else if (typeof input.email === "string") {
        const trimmed = input.email.trim();
        if (trimmed.length > emailLimit || !trimmed.includes("@")) return { kind: "invalid" as const };
        email = trimmed;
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
               email = CASE WHEN $3::boolean THEN $4 ELSE email END,
               active = COALESCE($5, active),
               password_hash = COALESCE($6, password_hash),
               updated_at = NOW()
           WHERE id = $1`,
          [
            input.id,
            displayName ?? null,
            email !== undefined,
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
  input: { readonly handle?: string; readonly identifier?: string; readonly password: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ readonly handle: string; readonly role: AuthRole } | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  const identifier = normalizeIdentifier(input.identifier ?? input.handle ?? "");
  if (!identifier) return undefined;
  try {
    const row = await withAuthClient(env, async (client) => {
      const byEmail = identifierLooksLikeEmail(identifier);
      const result = await client.query<{ handle: string; role: string; password_hash: string | null; active: boolean }>(
        byEmail
          ? `SELECT handle, role, password_hash, active FROM auth_users WHERE email IS NOT NULL AND LOWER(email) = LOWER($1) LIMIT 1`
          : `SELECT handle, role, password_hash, active FROM auth_users WHERE handle = $1 LIMIT 1`,
        [byEmail ? identifier : identifier.toLowerCase()],
      );
      return result.rows[0];
    });
    if (!row || row.active !== true || !row.password_hash || !isAuthRole(row.role)) return undefined;
    const { parsePasswordHash, verifyPassword } = await import("./password");
    const hash = parsePasswordHash(row.password_hash);
    if (!hash) return undefined;
    if (!(await verifyPassword(input.password, hash))) return undefined;
    return { handle: row.handle, role: row.role };
  } catch {
    return undefined;
  }
}
