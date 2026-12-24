import { MigrateDownArgs, MigrateUpArgs, sql } from "@payloadcms/db-postgres";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    INSERT INTO "projects" (
      "title",
      "slug",
      "sort_order",
      "label",
      "summary",
      "did",
      "motif",
      "link_title",
      "link_href",
      "_status"
    )
    SELECT
      'The Nicol Family Story',
      'nicol-family-story',
      6,
      'family.snicol.com',
      'Interactive 28-slide family history presentation featuring an animated Golden-Hour Twilight Oak family tree and video, plus a 6-view morphing genealogy explorer covering 140 verified ancestors across 14 generations.',
      'An interactive 28-slide family history presentation with an animated Golden-Hour Twilight Oak family tree and video, and a 6-view morphing genealogy explorer covering 140 verified ancestors across 14 generations.',
      'nicol-family-story',
      'family.snicol.com',
      'https://family.snicol.com',
      'published'
    WHERE NOT EXISTS (
      SELECT 1 FROM "projects" WHERE "slug" = 'nicol-family-story'
    );

    INSERT INTO "_projects_v" (
      "parent_id",
      "version_title",
      "version_slug",
      "version_sort_order",
      "version_label",
      "version_summary",
      "version_did",
      "version_motif",
      "version_link_title",
      "version_link_href",
      "version_updated_at",
      "version_created_at",
      "version__status",
      "latest"
    )
    SELECT
      projects.id,
      projects.title,
      projects.slug,
      projects.sort_order,
      projects.label,
      projects.summary,
      projects.did,
      projects.motif::text::"enum__projects_v_version_motif",
      projects.link_title,
      projects.link_href,
      projects.updated_at,
      projects.created_at,
      projects._status::text::"enum__projects_v_version_status",
      true
    FROM "projects"
    WHERE projects.slug = 'nicol-family-story'
      AND NOT EXISTS (
        SELECT 1 FROM "_projects_v" WHERE "_projects_v"."version_slug" = 'nicol-family-story'
      );
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DELETE FROM "_projects_v" WHERE "version_slug" = 'nicol-family-story';
    DELETE FROM "projects" WHERE "slug" = 'nicol-family-story';
  `);
}
