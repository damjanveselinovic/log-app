CREATE TABLE "fun_facts" (
	"month_day" text PRIMARY KEY NOT NULL,
	"facts" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
