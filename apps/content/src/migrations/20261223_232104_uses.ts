import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "uses_groups_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar NOT NULL,
  	"href" varchar
  );
  
  CREATE TABLE "uses_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL
  );
  
  CREATE TABLE "uses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lede" varchar NOT NULL,
  	"updated_at_label" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "uses_groups_items" ADD CONSTRAINT "uses_groups_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."uses_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "uses_groups" ADD CONSTRAINT "uses_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."uses"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "uses_groups_items_order_idx" ON "uses_groups_items" USING btree ("_order");
  CREATE INDEX "uses_groups_items_parent_id_idx" ON "uses_groups_items" USING btree ("_parent_id");
  CREATE INDEX "uses_groups_order_idx" ON "uses_groups" USING btree ("_order");
  CREATE INDEX "uses_groups_parent_id_idx" ON "uses_groups" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "uses_groups_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "uses_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "uses" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "uses_groups_items" CASCADE;
  DROP TABLE "uses_groups" CASCADE;
  DROP TABLE "uses" CASCADE;`)
}
