CREATE TABLE "madtsuki_device_requests" (
	"request_hash" text PRIMARY KEY NOT NULL,
	"device_code" text NOT NULL,
	"player_id" uuid,
	"interval_seconds" integer NOT NULL,
	"polled_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "madtsuki_device_requests_interval_check" CHECK ("madtsuki_device_requests"."interval_seconds" >= 0)
);
--> statement-breakpoint
ALTER TABLE "madtsuki_device_requests" ADD CONSTRAINT "madtsuki_device_requests_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "madtsuki_device_requests_expires_at_idx" ON "madtsuki_device_requests" USING btree ("expires_at");