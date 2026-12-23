import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_til_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__til_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "til" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar,
  	"body" varchar,
  	"link" varchar,
  	"link_label" varchar,
  	"published_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_til_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "til_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_til_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_body" varchar,
  	"version_link" varchar,
  	"version_link_label" varchar,
  	"version_published_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__til_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_til_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "now_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"category" varchar,
  	"title" varchar NOT NULL,
  	"body" varchar NOT NULL,
  	"href" varchar,
  	"link_label" varchar
  );
  
  CREATE TABLE "now" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lede" varchar NOT NULL,
  	"updated_at_label" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "til_id" integer;
  ALTER TABLE "til_texts" ADD CONSTRAINT "til_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."til"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_til_v" ADD CONSTRAINT "_til_v_parent_id_til_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."til"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_til_v_texts" ADD CONSTRAINT "_til_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_til_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "now_items" ADD CONSTRAINT "now_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."now"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "til_slug_idx" ON "til" USING btree ("slug");
  CREATE INDEX "til_updated_at_idx" ON "til" USING btree ("updated_at");
  CREATE INDEX "til_created_at_idx" ON "til" USING btree ("created_at");
  CREATE INDEX "til__status_idx" ON "til" USING btree ("_status");
  CREATE INDEX "til_texts_order_parent" ON "til_texts" USING btree ("order","parent_id");
  CREATE INDEX "_til_v_parent_idx" ON "_til_v" USING btree ("parent_id");
  CREATE INDEX "_til_v_version_version_slug_idx" ON "_til_v" USING btree ("version_slug");
  CREATE INDEX "_til_v_version_version_updated_at_idx" ON "_til_v" USING btree ("version_updated_at");
  CREATE INDEX "_til_v_version_version_created_at_idx" ON "_til_v" USING btree ("version_created_at");
  CREATE INDEX "_til_v_version_version__status_idx" ON "_til_v" USING btree ("version__status");
  CREATE INDEX "_til_v_created_at_idx" ON "_til_v" USING btree ("created_at");
  CREATE INDEX "_til_v_updated_at_idx" ON "_til_v" USING btree ("updated_at");
  CREATE INDEX "_til_v_latest_idx" ON "_til_v" USING btree ("latest");
  CREATE INDEX "_til_v_texts_order_parent" ON "_til_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "now_items_order_idx" ON "now_items" USING btree ("_order");
  CREATE INDEX "now_items_parent_id_idx" ON "now_items" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_til_fk" FOREIGN KEY ("til_id") REFERENCES "public"."til"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_til_id_idx" ON "payload_locked_documents_rels" USING btree ("til_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "til" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "til_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_til_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_til_v_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "now_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "now" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "til" CASCADE;
  DROP TABLE "til_texts" CASCADE;
  DROP TABLE "_til_v" CASCADE;
  DROP TABLE "_til_v_texts" CASCADE;
  DROP TABLE "now_items" CASCADE;
  DROP TABLE "now" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_til_fk";
  
  DROP INDEX "payload_locked_documents_rels_til_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "til_id";
  DROP TYPE "public"."enum_til_status";
  DROP TYPE "public"."enum__til_v_version_status";`)
}
