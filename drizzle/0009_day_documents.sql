CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"day_id" uuid,
	"booking_id" uuid,
	"blocks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_one_owner" CHECK (("documents"."day_id" is null) <> ("documents"."booking_id" is null))
);
--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "in_gallery" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_day_id_trip_days_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."trip_days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "documents_day_unique" ON "documents" USING btree ("day_id");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_booking_unique" ON "documents" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "documents_trip_idx" ON "documents" USING btree ("trip_id");--> statement-breakpoint
-- A day's notes become the first words of its document, a paragraph a line. The
-- column stays for one release so the pod still serving during the rollout keeps
-- working; nothing reads it after this.
INSERT INTO "documents" ("trip_id", "day_id", "blocks", "revision")
SELECT d."trip_id", d."id",
  (SELECT jsonb_agg(jsonb_build_object(
      'id', l.n,
      'type', 'paragraph',
      'text', CASE WHEN l.line = '' THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('text', l.line)) END
    ) ORDER BY l.n)
   FROM unnest(string_to_array(d."notes", E'\n')) WITH ORDINALITY AS l(line, n)),
  1
FROM "trip_days" d
WHERE d."notes" IS NOT NULL AND btrim(d."notes") <> '';
