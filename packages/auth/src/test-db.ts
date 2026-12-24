import { hashPassword } from "./password";
import { ownerEmail } from "./db-session";
import { ensureEmailOnlyAuthSchema } from "./test-auth-schema";

export async function resolveDatabaseUrl(): Promise<string | undefined> {
  const configured = process.env.DATABASE_URL?.trim() || process.env.SNICOL_AUTH_TEST_DATABASE_URL?.trim();
  if (configured) return configured;
  const fallback = "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_test";
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: fallback, max: 1, connectionTimeoutMillis: 1000 });
  try {
    await pool.query("SELECT 1");
    return fallback;
  } catch {
    return undefined;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

export async function ensureOwnerPassword(databaseUrl: string, password: string): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await ensureEmailOnlyAuthSchema(pool);
    const passwordHash = await hashPassword(password);
    await pool.query(`UPDATE auth_users SET password_hash = $1, active = true, updated_at = now() WHERE role = 'owner' OR LOWER(email) = $2`, [
      passwordHash,
      ownerEmail,
    ]);
  } finally {
    await pool.end();
  }
}
