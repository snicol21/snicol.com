const loopbackHosts = new Set(["127.0.0.1", "localhost", "::1"]);

function envValue(name: string): string | undefined {
  const value = process.env[name];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Loopback host for content tests. Defaults to 127.0.0.1, which is where CI runs Postgres. */
export function testDatabaseHost(): string {
  const host = envValue("SNICOL_TEST_DB_HOST") ?? envValue("PGHOST") ?? "127.0.0.1";
  if (!loopbackHosts.has(host)) throw new Error("refusing non-local database");
  return host;
}

/** Port for content tests. Defaults to 5432, which is where CI runs Postgres. */
export function testDatabasePort(): string {
  const port = envValue("SNICOL_TEST_DB_PORT") ?? envValue("PGPORT") ?? "5432";
  if (!/^\d+$/.test(port)) throw new Error("refusing non-local database");
  return port;
}

/** Local Postgres URL. `auth` is `user` or `user:password`. */
export function testDatabaseUrl(database: string, auth = "payload"): string {
  return `postgresql://${auth}@${testDatabaseHost()}:${testDatabasePort()}/${database}`;
}
