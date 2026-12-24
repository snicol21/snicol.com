import { MigrateDownArgs, MigrateUpArgs, sql } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE "auth_users"
    SET "email" = 'spencer.nicol@gmail.com',
        "updated_at" = now()
    WHERE "role" = 'owner'
      AND ("email" IS NULL OR btrim("email") = '');

    UPDATE "auth_users"
    SET "email" = 'user-' || replace("id"::text, '-', '') || '@users.invalid',
        "updated_at" = now()
    WHERE "email" IS NULL OR btrim("email") = '';

    UPDATE "auth_users"
    SET "email" = lower(btrim("email")),
        "updated_at" = now()
    WHERE "email" IS NOT NULL
      AND "email" <> lower(btrim("email"));

    ALTER TABLE "auth_users" ALTER COLUMN "email" SET NOT NULL;

    DROP INDEX IF EXISTS "auth_users_email_lower_unique";
    CREATE UNIQUE INDEX IF NOT EXISTS "auth_users_email_lower_unique"
      ON "auth_users" (LOWER("email"));

    ALTER TABLE "auth_users" DROP CONSTRAINT IF EXISTS "auth_users_handle_unique";
    ALTER TABLE "auth_users" DROP COLUMN IF EXISTS "handle";
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "auth_users" ADD COLUMN IF NOT EXISTS "handle" text;

    UPDATE "auth_users"
    SET "handle" = CASE
      WHEN "role" = 'owner' THEN 'spencer'
      ELSE left(regexp_replace(split_part("email", '@', 1), '[^a-z0-9_-]', '', 'g'), 32)
    END
    WHERE "handle" IS NULL OR btrim("handle") = '';

    UPDATE "auth_users"
    SET "handle" = 'user' || substr(replace("id"::text, '-', ''), 1, 28)
    WHERE "handle" IS NULL OR btrim("handle") = '' OR length("handle") < 2;

    ALTER TABLE "auth_users" ALTER COLUMN "handle" SET NOT NULL;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'auth_users_handle_unique'
      ) THEN
        ALTER TABLE "auth_users" ADD CONSTRAINT "auth_users_handle_unique" UNIQUE ("handle");
      END IF;
    END $$;

    DROP INDEX IF EXISTS "auth_users_email_lower_unique";
    CREATE UNIQUE INDEX IF NOT EXISTS "auth_users_email_lower_unique"
      ON "auth_users" (LOWER("email"))
      WHERE "email" IS NOT NULL;

    ALTER TABLE "auth_users" ALTER COLUMN "email" DROP NOT NULL;
  `);
}
