import { MigrateDownArgs, MigrateUpArgs, sql } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TYPE "public"."enum_projects_motif" ADD VALUE IF NOT EXISTS 'leisel-rose';
    ALTER TYPE "public"."enum__projects_v_version_motif" ADD VALUE IF NOT EXISTS 'leisel-rose';
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    SELECT 1;
  `);
}
