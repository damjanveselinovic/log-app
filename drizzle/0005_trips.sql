CREATE TABLE "trips" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"eur_rate" numeric(10, 4),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trips_dates_order" CHECK ("trips"."end_date" >= "trips"."start_date"),
	CONSTRAINT "trips_rate_positive" CHECK ("trips"."eur_rate" > 0)
);
--> statement-breakpoint
ALTER TABLE "days" ADD COLUMN "money_spent_eur" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "amount_eur" numeric(12, 2);--> statement-breakpoint
CREATE INDEX "trips_dates_idx" ON "trips" USING btree ("start_date","end_date");--> statement-breakpoint
ALTER TABLE "days" ADD CONSTRAINT "days_money_eur_nonneg" CHECK ("days"."money_spent_eur" >= 0);--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_amount_eur_nonneg" CHECK ("expenses"."amount_eur" >= 0);