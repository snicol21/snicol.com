const backfillDatabase = "payload_key_backfill";
const adminDatabase = "payload_test";

export function localBackfillUrls(value: string): { readonly admin: string; readonly app: string; readonly owner: string } {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("refusing to run the backfill check against this database");
  }
  const postgres = parsed.protocol === "postgresql:" || parsed.protocol === "postgres:";
  const local = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  if (!postgres || !local || parsed.pathname !== `/${backfillDatabase}` || parsed.search !== "" || parsed.hash !== "" || /[?#]/.test(value)) {
    throw new Error("refusing to run the backfill check against this database");
  }
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(parsed.username)) {
    throw new Error("refusing to run the backfill check against this database");
  }
  const app = new URL(parsed.href);
  app.search = "";
  app.hash = "";
  const admin = new URL(app.href);
  admin.pathname = `/${adminDatabase}`;
  admin.search = "";
  admin.hash = "";
  return { admin: admin.href, app: app.href, owner: parsed.username };
}
