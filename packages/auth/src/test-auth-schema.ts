import type { Pool } from "pg";
import { ownerEmail } from "./db-session";

export async function ensureEmailOnlyAuthSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth_users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      email text,
      display_name text NOT NULL,
      role text NOT NULL,
      password_hash text,
      active boolean DEFAULT true NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      token_hash text NOT NULL UNIQUE,
      expires_at timestamptz NOT NULL,
      revoked_at timestamptz,
      created_at timestamptz DEFAULT now() NOT NULL,
      last_seen_at timestamptz DEFAULT now() NOT NULL,
      user_agent text
    );
    CREATE TABLE IF NOT EXISTS auth_grants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      section text NOT NULL,
      granted_by uuid REFERENCES auth_users(id),
      created_at timestamptz DEFAULT now() NOT NULL,
      UNIQUE (user_id, section)
    );
    CREATE TABLE IF NOT EXISTS auth_credentials (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      type text NOT NULL,
      credential_id text UNIQUE,
      public_key text,
      counter bigint DEFAULT 0 NOT NULL,
      transports text,
      secret_encrypted text,
      label text,
      created_at timestamptz DEFAULT now() NOT NULL,
      last_used_at timestamptz
    );
  `);

  const handleColumn = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_name = 'auth_users' AND column_name = 'handle'
     ) AS exists`,
  );
  if (handleColumn.rows[0]?.exists) {
    await pool.query(
      `UPDATE auth_users
       SET email = $1, updated_at = now()
       WHERE role = 'owner' AND (email IS NULL OR btrim(email) = '')`,
      [ownerEmail],
    );
    await pool.query(`
      UPDATE auth_users
      SET email = 'user-' || replace(id::text, '-', '') || '@users.invalid',
          updated_at = now()
      WHERE email IS NULL OR btrim(email) = '';
      UPDATE auth_users
      SET email = lower(btrim(email)), updated_at = now()
      WHERE email IS NOT NULL AND email <> lower(btrim(email));
      ALTER TABLE auth_users ALTER COLUMN email SET NOT NULL;
      ALTER TABLE auth_users DROP CONSTRAINT IF EXISTS auth_users_handle_unique;
      ALTER TABLE auth_users DROP COLUMN IF EXISTS handle;
    `);
  } else {
    await pool.query(`ALTER TABLE auth_users ALTER COLUMN email SET NOT NULL`).catch(() => undefined);
  }

  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS auth_users_email_lower_unique ON auth_users (LOWER(email))`);
  await pool.query(
    `INSERT INTO auth_users (email, display_name, role, active)
     SELECT $1, 'Spencer Nicol', 'owner', true
     WHERE NOT EXISTS (SELECT 1 FROM auth_users WHERE role = 'owner')`,
    [ownerEmail],
  );
  await pool.query(
    `UPDATE auth_users SET email = $1, active = true, updated_at = now()
     WHERE role = 'owner' AND (email IS NULL OR email = '' OR LOWER(email) <> $1)`,
    [ownerEmail],
  );
}
