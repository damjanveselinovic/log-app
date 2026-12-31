CREATE TABLE "day_photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"day_id" integer NOT NULL,
	"key" text NOT NULL,
	"thumb_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "day_photos_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "day_photos" ADD CONSTRAINT "day_photos_day_id_days_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "day_photos_day_idx" ON "day_photos" USING btree ("day_id");--> statement-breakpoint
-- Keep every existing photo: each day's single photo becomes its first row here (no thumbnail yet).
INSERT INTO "day_photos" ("day_id", "key", "created_at")
SELECT "id", "photo_key", "updated_at" FROM "days" WHERE "photo_key" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "days" DROP COLUMN "photo_key";