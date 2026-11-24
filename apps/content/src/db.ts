function isMigrateCommand(argv: readonly string[]): boolean {
  return argv.some((arg) => arg === "migrate" || arg.startsWith("migrate:"));
}

export function databaseSettings(
  env: NodeJS.ProcessEnv,
  argv: readonly string[] = process.argv,
): { connectionString: string; push: false } {
  const pooled = env.DATABASE_URL?.trim();
  const unpooled = env.DATABASE_URL_UNPOOLED?.trim();
  const connectionString = isMigrateCommand(argv) ? unpooled || pooled : pooled;
  if (!connectionString) throw new Error("DATABASE_URL is required");
  return { connectionString, push: false };
}
