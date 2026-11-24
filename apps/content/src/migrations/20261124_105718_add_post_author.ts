import { MigrateUpArgs, MigrateDownArgs, sql } from "@payloadcms/db-postgres";
import { bigOSlug, publishBigOPost } from "../content/big-o-post";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "posts" ADD COLUMN "author" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_author" varchar;`);
  await publishBigOPost(payload, req);
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await payload.delete({
    collection: "posts",
    overrideAccess: true,
    req,
    where: { slug: { equals: bigOSlug } },
  });
  await db.execute(sql`
   ALTER TABLE "posts" DROP COLUMN "author";
  ALTER TABLE "_posts_v" DROP COLUMN "version_author";`);
}
