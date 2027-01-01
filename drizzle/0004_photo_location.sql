ALTER TABLE "day_photos" ADD COLUMN "taken_at" timestamp;--> statement-breakpoint
ALTER TABLE "day_photos" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "day_photos" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "day_photos" ADD COLUMN "location_source" text;--> statement-breakpoint
ALTER TABLE "day_photos" ADD CONSTRAINT "day_photos_location_valid" CHECK (("day_photos"."lat" is null) = ("day_photos"."lng" is null) and ("day_photos"."lat" is null or ("day_photos"."lat" between -90 and 90 and "day_photos"."lng" between -180 and 180)));