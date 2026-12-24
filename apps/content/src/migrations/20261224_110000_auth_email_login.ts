import { MigrateDownArgs, MigrateUpArgs, sql } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE "auth_users"
    SET "email" = 'spencer.nicol@gmail.com',
        "updated_at" = now()
    WHERE "handle" = 'spencer'
      AND "role" = 'owner'
      AND "email" IS NULL;

    CREATE UNIQUE INDEX IF NOT EXISTS "auth_users_email_lower_unique"
      ON "auth_users" (LOWER("email"))
      WHERE "email" IS NOT NULL;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "auth_users_email_lower_unique";
  `);
}
