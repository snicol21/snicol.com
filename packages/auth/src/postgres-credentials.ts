import { isAuthRole } from "./grants";
import { identifierLooksLikeEmail, normalizeIdentifier } from "./postgres-admin";
import { postgresAuthConfigured, withAuthClient } from "./postgres-sessions";

export type AuthUserRecord = {
  readonly id: string;
  readonly handle: string;
  readonly displayName: string;
  readonly active: boolean;
  readonly email: string | null;
  readonly role: "owner" | "member";
};

export type PasskeyRecord = {
  readonly id: string;
  readonly userId: string;
  readonly credentialId: string;
  readonly publicKey: string;
  readonly counter: number;
  readonly transports: readonly string[];
  readonly label: string | null;
  readonly createdAt: string;
  readonly lastUsedAt: string | null;
};

export type TotpRecord = {
  readonly id: string;
  readonly userId: string;
  readonly secretEncrypted: string;
  readonly createdAt: string;
  readonly lastUsedAt: string | null;
};

export type AccountSessionRecord = {
  readonly id: string;
  readonly createdAt: string;
  readonly lastSeenAt: string;
  readonly userAgent: string | null;
  readonly current: boolean;
};

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && /^-?\d+$/.test(value)) return Number(value);
  return undefined;
}

function asIso(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  if (typeof value === "string" && value.length > 0) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return undefined;
}

function parseTransports(value: unknown): string[] {
  if (typeof value !== "string" || value.length === 0) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return [];
  }
}

function asAuthUser(row: {
  id: string;
  handle: string;
  display_name: string;
  active: boolean;
  email: string | null;
  role: string;
}): AuthUserRecord | undefined {
  if (!isAuthRole(row.role)) return undefined;
  return {
    id: row.id,
    handle: row.handle,
    displayName: row.display_name,
    active: row.active === true,
    email: typeof row.email === "string" && row.email.length > 0 ? row.email : null,
    role: row.role,
  };
}

export async function lookupAuthUserByHandle(
  handle: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<AuthUserRecord | undefined> {
  return lookupAuthUserByIdentifier(handle, env);
}

export async function lookupAuthUserByIdentifier(
  identifier: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<AuthUserRecord | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  const normalized = normalizeIdentifier(identifier);
  if (!normalized) return undefined;
  try {
    return await withAuthClient(env, async (client) => {
      const byEmail = identifierLooksLikeEmail(normalized);
      const result = await client.query<{
        id: string;
        handle: string;
        display_name: string;
        active: boolean;
        email: string | null;
        role: string;
      }>(
        byEmail
          ? `SELECT id, handle, display_name, active, email, role FROM auth_users WHERE email IS NOT NULL AND LOWER(email) = LOWER($1) LIMIT 1`
          : `SELECT id, handle, display_name, active, email, role FROM auth_users WHERE handle = $1 LIMIT 1`,
        [byEmail ? normalized : normalized.toLowerCase()],
      );
      const row = result.rows[0];
      return row ? asAuthUser(row) : undefined;
    });
  } catch {
    return undefined;
  }
}

export async function lookupAuthUserById(
  userId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<AuthUserRecord | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  try {
    return await withAuthClient(env, async (client) => {
      const result = await client.query<{
        id: string;
        handle: string;
        display_name: string;
        active: boolean;
        email: string | null;
        role: string;
      }>(`SELECT id, handle, display_name, active, email, role FROM auth_users WHERE id = $1 LIMIT 1`, [userId]);
      const row = result.rows[0];
      return row ? asAuthUser(row) : undefined;
    });
  } catch {
    return undefined;
  }
}

export async function listPasskeys(userId: string, env: NodeJS.ProcessEnv = process.env): Promise<PasskeyRecord[]> {
  if (!postgresAuthConfigured(env)) return [];
  try {
    const rows = await withAuthClient(env, async (client) => {
      const result = await client.query(
        `SELECT id, user_id, credential_id, public_key, counter, transports, label, created_at, last_used_at
         FROM auth_credentials WHERE user_id = $1 AND type = 'passkey' ORDER BY created_at ASC`,
        [userId],
      );
      return result.rows;
    });
    return (rows ?? []).flatMap((row) => {
      const id = asString(row.id);
      const owner = asString(row.user_id);
      const credentialId = asString(row.credential_id);
      const publicKey = asString(row.public_key);
      const counter = asNumber(row.counter);
      const createdAt = asIso(row.created_at);
      if (!id || !owner || !credentialId || !publicKey || counter === undefined || !createdAt) return [];
      return [
        {
          id,
          userId: owner,
          credentialId,
          publicKey,
          counter,
          transports: parseTransports(row.transports),
          label: typeof row.label === "string" ? row.label : null,
          createdAt,
          lastUsedAt: asIso(row.last_used_at) ?? null,
        },
      ];
    });
  } catch {
    return [];
  }
}

export async function lookupPasskeyByCredentialId(
  credentialId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<(PasskeyRecord & { readonly userActive: boolean; readonly handle: string }) | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  try {
    return await withAuthClient(env, async (client) => {
      const result = await client.query(
        `SELECT c.id, c.user_id, c.credential_id, c.public_key, c.counter, c.transports, c.label, c.created_at, c.last_used_at,
                u.active, u.handle
         FROM auth_credentials c
         JOIN auth_users u ON u.id = c.user_id
         WHERE c.type = 'passkey' AND c.credential_id = $1
         LIMIT 1`,
        [credentialId],
      );
      const row = result.rows[0];
      if (!row) return undefined;
      const id = asString(row.id);
      const userId = asString(row.user_id);
      const storedId = asString(row.credential_id);
      const publicKey = asString(row.public_key);
      const counter = asNumber(row.counter);
      const createdAt = asIso(row.created_at);
      const handle = asString(row.handle);
      if (!id || !userId || !storedId || !publicKey || counter === undefined || !createdAt || !handle) return undefined;
      return {
        id,
        userId,
        credentialId: storedId,
        publicKey,
        counter,
        transports: parseTransports(row.transports),
        label: typeof row.label === "string" ? row.label : null,
        createdAt,
        lastUsedAt: asIso(row.last_used_at) ?? null,
        userActive: row.active === true,
        handle,
      };
    });
  } catch {
    return undefined;
  }
}

export async function insertPasskey(
  input: {
    readonly userId: string;
    readonly credentialId: string;
    readonly publicKey: string;
    readonly counter: number;
    readonly transports: readonly string[];
    readonly label: string;
  },
  env: NodeJS.ProcessEnv = process.env,
): Promise<PasskeyRecord | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  try {
    return await withAuthClient(env, async (client) => {
      const result = await client.query(
        `INSERT INTO auth_credentials (user_id, type, credential_id, public_key, counter, transports, label)
         VALUES ($1, 'passkey', $2, $3, $4, $5, $6)
         RETURNING id, user_id, credential_id, public_key, counter, transports, label, created_at, last_used_at`,
        [input.userId, input.credentialId, input.publicKey, input.counter, JSON.stringify(input.transports), input.label],
      );
      const row = result.rows[0];
      if (!row) return undefined;
      const id = asString(row.id);
      const createdAt = asIso(row.created_at);
      if (!id || !createdAt) return undefined;
      return {
        id,
        userId: input.userId,
        credentialId: input.credentialId,
        publicKey: input.publicKey,
        counter: input.counter,
        transports: input.transports,
        label: input.label,
        createdAt,
        lastUsedAt: null,
      };
    });
  } catch {
    return undefined;
  }
}

export async function updatePasskeyUse(
  input: { readonly id: string; readonly counter: number },
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (!postgresAuthConfigured(env)) return false;
  try {
    const updated = await withAuthClient(env, async (client) => {
      const result = await client.query(
        `UPDATE auth_credentials SET counter = $2, last_used_at = NOW() WHERE id = $1 AND type = 'passkey'`,
        [input.id, input.counter],
      );
      return (result.rowCount ?? 0) > 0;
    });
    return updated === true;
  } catch {
    return false;
  }
}

export async function lookupTotp(userId: string, env: NodeJS.ProcessEnv = process.env): Promise<TotpRecord | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  try {
    return await withAuthClient(env, async (client) => {
      const result = await client.query(
        `SELECT id, user_id, secret_encrypted, created_at, last_used_at
         FROM auth_credentials WHERE user_id = $1 AND type = 'totp' ORDER BY created_at DESC LIMIT 1`,
        [userId],
      );
      const row = result.rows[0];
      if (!row) return undefined;
      const id = asString(row.id);
      const owner = asString(row.user_id);
      const secretEncrypted = asString(row.secret_encrypted);
      const createdAt = asIso(row.created_at);
      if (!id || !owner || !secretEncrypted || !createdAt) return undefined;
      return { id, userId: owner, secretEncrypted, createdAt, lastUsedAt: asIso(row.last_used_at) ?? null };
    });
  } catch {
    return undefined;
  }
}

export async function replaceTotp(
  input: { readonly userId: string; readonly secretEncrypted: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<TotpRecord | undefined> {
  if (!postgresAuthConfigured(env)) return undefined;
  try {
    return await withAuthClient(env, async (client) => {
      await client.query(`DELETE FROM auth_credentials WHERE user_id = $1 AND type = 'totp'`, [input.userId]);
      const result = await client.query(
        `INSERT INTO auth_credentials (user_id, type, secret_encrypted, label)
         VALUES ($1, 'totp', $2, 'Authenticator app')
         RETURNING id, user_id, secret_encrypted, created_at, last_used_at`,
        [input.userId, input.secretEncrypted],
      );
      const row = result.rows[0];
      if (!row) return undefined;
      const id = asString(row.id);
      const createdAt = asIso(row.created_at);
      if (!id || !createdAt) return undefined;
      return {
        id,
        userId: input.userId,
        secretEncrypted: input.secretEncrypted,
        createdAt,
        lastUsedAt: null,
      };
    });
  } catch {
    return undefined;
  }
}

export async function touchTotp(id: string, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  if (!postgresAuthConfigured(env)) return;
  try {
    await withAuthClient(env, async (client) => {
      await client.query(`UPDATE auth_credentials SET last_used_at = NOW() WHERE id = $1 AND type = 'totp'`, [id]);
    });
  } catch {
    return;
  }
}

export async function deleteCredentialForUser(
  input: { readonly userId: string; readonly credentialRowId: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (!postgresAuthConfigured(env)) return false;
  try {
    const deleted = await withAuthClient(env, async (client) => {
      const result = await client.query(`DELETE FROM auth_credentials WHERE id = $1 AND user_id = $2`, [
        input.credentialRowId,
        input.userId,
      ]);
      return (result.rowCount ?? 0) > 0;
    });
    return deleted === true;
  } catch {
    return false;
  }
}

export async function listAccountSessions(
  input: { readonly userId: string; readonly currentSessionId?: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<AccountSessionRecord[]> {
  if (!postgresAuthConfigured(env)) return [];
  try {
    const rows = await withAuthClient(env, async (client) => {
      const result = await client.query(
        `SELECT id, created_at, last_seen_at, user_agent
         FROM auth_sessions
         WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
         ORDER BY last_seen_at DESC`,
        [input.userId],
      );
      return result.rows;
    });
    return (rows ?? []).flatMap((row) => {
      const id = asString(row.id);
      const createdAt = asIso(row.created_at);
      const lastSeenAt = asIso(row.last_seen_at);
      if (!id || !createdAt || !lastSeenAt) return [];
      return [
        {
          id,
          createdAt,
          lastSeenAt,
          userAgent: typeof row.user_agent === "string" ? row.user_agent : null,
          current: input.currentSessionId === id,
        },
      ];
    });
  } catch {
    return [];
  }
}

export async function revokeOtherAccountSessions(
  input: { readonly userId: string; readonly currentSessionId?: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  if (!postgresAuthConfigured(env)) return 0;
  try {
    const count = await withAuthClient(env, async (client) => {
      const result = input.currentSessionId
        ? await client.query(
            `UPDATE auth_sessions SET revoked_at = NOW()
             WHERE user_id = $1 AND revoked_at IS NULL AND id <> $2`,
            [input.userId, input.currentSessionId],
          )
        : await client.query(
            `UPDATE auth_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
            [input.userId],
          );
      return result.rowCount ?? 0;
    });
    return count ?? 0;
  } catch {
    return 0;
  }
}
