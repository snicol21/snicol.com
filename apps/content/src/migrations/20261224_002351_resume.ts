import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "resume_experience_bullets" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "resume_experience" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"company" varchar NOT NULL,
  	"meta" varchar NOT NULL
  );
  
  CREATE TABLE "resume_education" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"line" varchar NOT NULL
  );
  
  CREATE TABLE "resume_publications_bullets" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "resume_publications" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"venue" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "resume_volunteering_bullets" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "resume_volunteering" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"company" varchar NOT NULL,
  	"meta" varchar NOT NULL
  );
  
  CREATE TABLE "resume" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tagline" varchar NOT NULL,
  	"summary" varchar NOT NULL,
  	"pdf_url" varchar,
  	"skills" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "resume_experience_bullets" ADD CONSTRAINT "resume_experience_bullets_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resume_experience"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resume_experience" ADD CONSTRAINT "resume_experience_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resume"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resume_education" ADD CONSTRAINT "resume_education_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resume"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resume_publications_bullets" ADD CONSTRAINT "resume_publications_bullets_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resume_publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resume_publications" ADD CONSTRAINT "resume_publications_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resume"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resume_volunteering_bullets" ADD CONSTRAINT "resume_volunteering_bullets_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resume_volunteering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resume_volunteering" ADD CONSTRAINT "resume_volunteering_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resume"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "resume_experience_bullets_order_idx" ON "resume_experience_bullets" USING btree ("_order");
  CREATE INDEX "resume_experience_bullets_parent_id_idx" ON "resume_experience_bullets" USING btree ("_parent_id");
  CREATE INDEX "resume_experience_order_idx" ON "resume_experience" USING btree ("_order");
  CREATE INDEX "resume_experience_parent_id_idx" ON "resume_experience" USING btree ("_parent_id");
  CREATE INDEX "resume_education_order_idx" ON "resume_education" USING btree ("_order");
  CREATE INDEX "resume_education_parent_id_idx" ON "resume_education" USING btree ("_parent_id");
  CREATE INDEX "resume_publications_bullets_order_idx" ON "resume_publications_bullets" USING btree ("_order");
  CREATE INDEX "resume_publications_bullets_parent_id_idx" ON "resume_publications_bullets" USING btree ("_parent_id");
  CREATE INDEX "resume_publications_order_idx" ON "resume_publications" USING btree ("_order");
  CREATE INDEX "resume_publications_parent_id_idx" ON "resume_publications" USING btree ("_parent_id");
  CREATE INDEX "resume_volunteering_bullets_order_idx" ON "resume_volunteering_bullets" USING btree ("_order");
  CREATE INDEX "resume_volunteering_bullets_parent_id_idx" ON "resume_volunteering_bullets" USING btree ("_parent_id");
  CREATE INDEX "resume_volunteering_order_idx" ON "resume_volunteering" USING btree ("_order");
  CREATE INDEX "resume_volunteering_parent_id_idx" ON "resume_volunteering" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "resume_experience_bullets" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resume_experience" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resume_education" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resume_publications_bullets" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resume_publications" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resume_volunteering_bullets" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resume_volunteering" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resume" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "resume_experience_bullets" CASCADE;
  DROP TABLE "resume_experience" CASCADE;
  DROP TABLE "resume_education" CASCADE;
  DROP TABLE "resume_publications_bullets" CASCADE;
  DROP TABLE "resume_publications" CASCADE;
  DROP TABLE "resume_volunteering_bullets" CASCADE;
  DROP TABLE "resume_volunteering" CASCADE;
  DROP TABLE "resume" CASCADE;`)
}
