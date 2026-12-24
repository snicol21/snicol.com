import { MigrateDownArgs, MigrateUpArgs, sql } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "auth_users" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "handle" text NOT NULL,
      "email" text,
      "display_name" text NOT NULL,
      "role" text NOT NULL,
      "password_hash" text,
      "active" boolean DEFAULT true NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "auth_users_handle_unique" UNIQUE ("handle"),
      CONSTRAINT "auth_users_email_unique" UNIQUE ("email"),
      CONSTRAINT "auth_users_role_check" CHECK ("role" IN ('owner', 'member'))
    );

    CREATE TABLE IF NOT EXISTS "auth_sessions" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" uuid NOT NULL,
      "token_hash" text NOT NULL,
      "expires_at" timestamp(3) with time zone NOT NULL,
      "revoked_at" timestamp(3) with time zone,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "last_seen_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "user_agent" text,
      CONSTRAINT "auth_sessions_token_hash_unique" UNIQUE ("token_hash")
    );

    CREATE TABLE IF NOT EXISTS "auth_grants" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" uuid NOT NULL,
      "section" text NOT NULL,
      "granted_by" uuid,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      CONSTRAINT "auth_grants_user_section_unique" UNIQUE ("user_id", "section")
    );

    CREATE TABLE IF NOT EXISTS "auth_credentials" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" uuid NOT NULL,
      "type" text NOT NULL,
      "credential_id" text,
      "public_key" text,
      "counter" bigint DEFAULT 0 NOT NULL,
      "transports" text,
      "secret_encrypted" text,
      "label" text,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "last_used_at" timestamp(3) with time zone,
      CONSTRAINT "auth_credentials_credential_id_unique" UNIQUE ("credential_id"),
      CONSTRAINT "auth_credentials_type_check" CHECK ("type" IN ('passkey', 'totp'))
    );

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'auth_sessions_user_id_fk'
      ) THEN
        ALTER TABLE "auth_sessions"
          ADD CONSTRAINT "auth_sessions_user_id_fk"
          FOREIGN KEY ("user_id") REFERENCES "auth_users"("id") ON DELETE cascade;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'auth_grants_user_id_fk'
      ) THEN
        ALTER TABLE "auth_grants"
          ADD CONSTRAINT "auth_grants_user_id_fk"
          FOREIGN KEY ("user_id") REFERENCES "auth_users"("id") ON DELETE cascade;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'auth_grants_granted_by_fk'
      ) THEN
        ALTER TABLE "auth_grants"
          ADD CONSTRAINT "auth_grants_granted_by_fk"
          FOREIGN KEY ("granted_by") REFERENCES "auth_users"("id") ON DELETE set null;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'auth_credentials_user_id_fk'
      ) THEN
        ALTER TABLE "auth_credentials"
          ADD CONSTRAINT "auth_credentials_user_id_fk"
          FOREIGN KEY ("user_id") REFERENCES "auth_users"("id") ON DELETE cascade;
      END IF;
    END $$;

    CREATE INDEX IF NOT EXISTS "auth_sessions_user_id_idx" ON "auth_sessions" USING btree ("user_id");
    CREATE INDEX IF NOT EXISTS "auth_sessions_expires_at_idx" ON "auth_sessions" USING btree ("expires_at");
    CREATE INDEX IF NOT EXISTS "auth_grants_user_id_idx" ON "auth_grants" USING btree ("user_id");
    CREATE INDEX IF NOT EXISTS "auth_credentials_user_id_idx" ON "auth_credentials" USING btree ("user_id");

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'auth_users' AND column_name = 'handle'
      ) THEN
        INSERT INTO "auth_users" ("handle", "email", "display_name", "role", "password_hash", "active")
        VALUES ('spencer', NULL, 'Spencer Nicol', 'owner', NULL, true)
        ON CONFLICT ("handle") DO NOTHING;
      ELSIF NOT EXISTS (SELECT 1 FROM "auth_users" WHERE "role" = 'owner') THEN
        INSERT INTO "auth_users" ("email", "display_name", "role", "password_hash", "active")
        VALUES ('spencer.nicol@gmail.com', 'Spencer Nicol', 'owner', NULL, true);
      END IF;
    END $$;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "auth_credentials" CASCADE;
    DROP TABLE IF EXISTS "auth_grants" CASCADE;
    DROP TABLE IF EXISTS "auth_sessions" CASCADE;
    DROP TABLE IF EXISTS "auth_users" CASCADE;
  `);
}
