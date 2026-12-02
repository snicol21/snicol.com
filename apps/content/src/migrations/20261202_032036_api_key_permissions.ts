import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "notes" ADD COLUMN "date" timestamp(3) with time zone;
  ALTER TABLE "journal" ADD COLUMN "date" timestamp(3) with time zone;
  ALTER TABLE "api_keys" ADD COLUMN "blog_read" boolean DEFAULT true;
  ALTER TABLE "api_keys" ADD COLUMN "blog_update" boolean DEFAULT true;
  ALTER TABLE "api_keys" ADD COLUMN "note_read" boolean DEFAULT true;
  ALTER TABLE "api_keys" ADD COLUMN "note_update" boolean DEFAULT true;
  ALTER TABLE "api_keys" ADD COLUMN "journal_read" boolean DEFAULT false;
  ALTER TABLE "api_keys" ADD COLUMN "journal_update" boolean DEFAULT false;
  UPDATE "api_keys" AS keys
  SET
    "blog_read" = EXISTS (
      SELECT 1 FROM "api_keys_scopes" AS scopes
      WHERE scopes."parent_id" = keys."id" AND scopes."value" = 'blog'
    ),
    "blog_update" = EXISTS (
      SELECT 1 FROM "api_keys_scopes" AS scopes
      WHERE scopes."parent_id" = keys."id" AND scopes."value" = 'blog'
    ),
    "note_read" = EXISTS (
      SELECT 1 FROM "api_keys_scopes" AS scopes
      WHERE scopes."parent_id" = keys."id" AND scopes."value" = 'note'
    ),
    "note_update" = EXISTS (
      SELECT 1 FROM "api_keys_scopes" AS scopes
      WHERE scopes."parent_id" = keys."id" AND scopes."value" = 'note'
    ),
    "journal_read" = false,
    "journal_update" = false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "notes" DROP COLUMN "date";
  ALTER TABLE "journal" DROP COLUMN "date";
  ALTER TABLE "api_keys" DROP COLUMN "blog_read";
  ALTER TABLE "api_keys" DROP COLUMN "blog_update";
  ALTER TABLE "api_keys" DROP COLUMN "note_read";
  ALTER TABLE "api_keys" DROP COLUMN "note_update";
  ALTER TABLE "api_keys" DROP COLUMN "journal_read";
  ALTER TABLE "api_keys" DROP COLUMN "journal_update";`)
}
