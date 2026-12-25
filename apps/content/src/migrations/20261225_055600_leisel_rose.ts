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
      'Leisel Rose',
      'leisel-rose',
      7,
      'leiselrose.com',
      'A Gloss Noir nail art studio app and interactive Lookbook built for Leisel.',
      'I built it with Next.js, Payload CMS, Neon Postgres, and Vercel Blob. Clients sign in with passwordless SMS or email through Twilio and Resend, keep a nail history, and a private studio tracker lives at /studio.',
      'leisel-rose',
      'leiselrose.com',
      'https://leiselrose.com',
      'published'
    WHERE NOT EXISTS (
      SELECT 1 FROM "projects" WHERE "slug" = 'leisel-rose'
    );

    INSERT INTO "projects_texts" ("order", "parent_id", "path", "text")
    SELECT items.ord, projects.id, 'builtWith', items.tech
    FROM "projects"
    CROSS JOIN (
      VALUES
        (1, 'Next.js'),
        (2, 'Payload CMS'),
        (3, 'Neon Postgres'),
        (4, 'Vercel Blob'),
        (5, 'Twilio'),
        (6, 'Resend')
    ) AS items(ord, tech)
    WHERE projects.slug = 'leisel-rose'
      AND NOT EXISTS (
        SELECT 1 FROM "projects_texts"
        WHERE "projects_texts"."parent_id" = projects.id
          AND "projects_texts"."path" = 'builtWith'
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
    WHERE projects.slug = 'leisel-rose'
      AND NOT EXISTS (
        SELECT 1 FROM "_projects_v" WHERE "_projects_v"."version_slug" = 'leisel-rose'
      );

    INSERT INTO "_projects_v_texts" ("order", "parent_id", "path", "text")
    SELECT items.ord, versions.id, 'builtWith', items.tech
    FROM "_projects_v" AS versions
    CROSS JOIN (
      VALUES
        (1, 'Next.js'),
        (2, 'Payload CMS'),
        (3, 'Neon Postgres'),
        (4, 'Vercel Blob'),
        (5, 'Twilio'),
        (6, 'Resend')
    ) AS items(ord, tech)
    WHERE versions.version_slug = 'leisel-rose'
      AND NOT EXISTS (
        SELECT 1 FROM "_projects_v_texts"
        WHERE "_projects_v_texts"."parent_id" = versions.id
          AND "_projects_v_texts"."path" = 'builtWith'
      );
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DELETE FROM "_projects_v_texts"
    WHERE "parent_id" IN (SELECT "id" FROM "_projects_v" WHERE "version_slug" = 'leisel-rose');
    DELETE FROM "_projects_v" WHERE "version_slug" = 'leisel-rose';
    DELETE FROM "projects_texts"
    WHERE "parent_id" IN (SELECT "id" FROM "projects" WHERE "slug" = 'leisel-rose');
    DELETE FROM "projects" WHERE "slug" = 'leisel-rose';
  `);
}
