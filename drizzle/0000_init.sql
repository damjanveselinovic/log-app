CREATE TYPE "public"."tracker_type" AS ENUM('boolean', 'number', 'scale', 'multi_select', 'text');--> statement-breakpoint
CREATE TABLE "day_people" (
	"day_id" integer NOT NULL,
	"person_id" integer NOT NULL,
	CONSTRAINT "day_people_day_id_person_id_pk" PRIMARY KEY("day_id","person_id")
);
--> statement-breakpoint
CREATE TABLE "days" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"gym" boolean,
	"calories" integer,
	"protein_g" integer,
	"carbs_g" integer,
	"fat_g" integer,
	"mood" smallint,
	"energy" smallint,
	"coffee_cups" smallint,
	"money_spent_rsd" integer,
	"chilled_at_home" boolean,
	"steps" integer,
	"screen_time_minutes" integer,
	"synced_at" timestamp with time zone,
	"memory_text" text,
	"photo_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "days_date_unique" UNIQUE("date"),
	CONSTRAINT "days_mood_range" CHECK ("days"."mood" between 1 and 10),
	CONSTRAINT "days_energy_range" CHECK ("days"."energy" between 1 and 10),
	CONSTRAINT "days_coffee_nonneg" CHECK ("days"."coffee_cups" >= 0),
	CONSTRAINT "days_calories_nonneg" CHECK ("days"."calories" >= 0),
	CONSTRAINT "days_protein_nonneg" CHECK ("days"."protein_g" >= 0),
	CONSTRAINT "days_carbs_nonneg" CHECK ("days"."carbs_g" >= 0),
	CONSTRAINT "days_fat_nonneg" CHECK ("days"."fat_g" >= 0),
	CONSTRAINT "days_money_nonneg" CHECK ("days"."money_spent_rsd" >= 0),
	CONSTRAINT "days_steps_nonneg" CHECK ("days"."steps" >= 0),
	CONSTRAINT "days_screen_time_range" CHECK ("days"."screen_time_minutes" between 0 and 1440)
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expense_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"day_id" integer NOT NULL,
	"amount_rsd" integer NOT NULL,
	"category_id" integer,
	"note" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_amount_nonneg" CHECK ("expenses"."amount_rsd" >= 0)
);
--> statement-breakpoint
CREATE TABLE "people" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"window_start" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracker_options" (
	"id" serial PRIMARY KEY NOT NULL,
	"tracker_id" integer NOT NULL,
	"label" text NOT NULL,
	"color" text,
	"archived" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracker_values" (
	"id" serial PRIMARY KEY NOT NULL,
	"tracker_id" integer NOT NULL,
	"day_id" integer NOT NULL,
	"value_bool" boolean,
	"value_num" numeric,
	"value_text" text,
	"value_options" integer[],
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tracker_values_tracker_day_uq" UNIQUE("tracker_id","day_id")
);
--> statement-breakpoint
CREATE TABLE "trackers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" "tracker_type" NOT NULL,
	"unit" text,
	"icon" text,
	"color" text,
	"goal" numeric,
	"archived" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workout_exercises" (
	"id" serial PRIMARY KEY NOT NULL,
	"day_id" integer NOT NULL,
	"exercise_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"note" text
);
--> statement-breakpoint
CREATE TABLE "workout_sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"workout_exercise_id" integer NOT NULL,
	"reps" smallint,
	"weight_kg" numeric(6, 2),
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "workout_sets_reps_nonneg" CHECK ("workout_sets"."reps" >= 0),
	CONSTRAINT "workout_sets_weight_nonneg" CHECK ("workout_sets"."weight_kg" >= 0)
);
--> statement-breakpoint
ALTER TABLE "day_people" ADD CONSTRAINT "day_people_day_id_days_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_people" ADD CONSTRAINT "day_people_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_day_id_days_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_id_expense_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."expense_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracker_options" ADD CONSTRAINT "tracker_options_tracker_id_trackers_id_fk" FOREIGN KEY ("tracker_id") REFERENCES "public"."trackers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracker_values" ADD CONSTRAINT "tracker_values_tracker_id_trackers_id_fk" FOREIGN KEY ("tracker_id") REFERENCES "public"."trackers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracker_values" ADD CONSTRAINT "tracker_values_day_id_days_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_day_id_days_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_sets" ADD CONSTRAINT "workout_sets_workout_exercise_id_workout_exercises_id_fk" FOREIGN KEY ("workout_exercise_id") REFERENCES "public"."workout_exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "day_people_person_idx" ON "day_people" USING btree ("person_id");--> statement-breakpoint
CREATE UNIQUE INDEX "exercises_name_lower_idx" ON "exercises" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "expense_categories_name_lower_idx" ON "expense_categories" USING btree (lower("name"));--> statement-breakpoint
CREATE INDEX "expenses_day_idx" ON "expenses" USING btree ("day_id");--> statement-breakpoint
CREATE UNIQUE INDEX "people_name_lower_idx" ON "people" USING btree (lower("name"));--> statement-breakpoint
CREATE INDEX "tracker_options_tracker_idx" ON "tracker_options" USING btree ("tracker_id");--> statement-breakpoint
CREATE INDEX "tracker_values_day_idx" ON "tracker_values" USING btree ("day_id");--> statement-breakpoint
CREATE INDEX "workout_exercises_day_idx" ON "workout_exercises" USING btree ("day_id");--> statement-breakpoint
CREATE INDEX "workout_sets_exercise_idx" ON "workout_sets" USING btree ("workout_exercise_id");