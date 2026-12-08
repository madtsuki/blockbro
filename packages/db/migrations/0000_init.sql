CREATE TABLE "adventures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"current_level" text,
	"level_count" integer DEFAULT 0 NOT NULL,
	"total_ticks" integer DEFAULT 0 NOT NULL,
	"total_xp" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "adventures_status_check" CHECK ("adventures"."status" in ('active', 'completed', 'abandoned')),
	CONSTRAINT "adventures_current_level_check" CHECK (("adventures"."status" = 'active') = ("adventures"."current_level" is not null)),
	CONSTRAINT "adventures_completed_at_check" CHECK (("adventures"."status" = 'completed') = ("adventures"."completed_at" is not null)),
	CONSTRAINT "adventures_totals_check" CHECK ("adventures"."level_count" >= 0 and "adventures"."total_ticks" >= 0 and "adventures"."total_xp" >= 0)
);
--> statement-breakpoint
CREATE TABLE "level_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"adventure_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"level_id" text NOT NULL,
	"exit" integer NOT NULL,
	"next_level" text NOT NULL,
	"ticks" integer NOT NULL,
	"xp" integer NOT NULL,
	"status" text DEFAULT 'unverified' NOT NULL,
	"rejection_reason" text,
	"log" text NOT NULL,
	"log_bytes" integer NOT NULL,
	"sim_version" integer NOT NULL,
	"game_version" text NOT NULL,
	"level_hash" text NOT NULL,
	"tuning_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"verified_at" timestamp with time zone,
	CONSTRAINT "level_runs_status_check" CHECK ("level_runs"."status" in ('unverified', 'verified', 'rejected')),
	CONSTRAINT "level_runs_exit_check" CHECK ("level_runs"."exit" between 1 and 3),
	CONSTRAINT "level_runs_values_check" CHECK ("level_runs"."position" >= 1 and "level_runs"."ticks" >= 1 and "level_runs"."xp" >= 0 and "level_runs"."log_bytes" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"display_name" text NOT NULL,
	"recovery_code_hash" text,
	"steam_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "players_recovery_code_hash_unique" UNIQUE("recovery_code_hash"),
	CONSTRAINT "players_steam_id_unique" UNIQUE("steam_id")
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"tokens" double precision NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adventures" ADD CONSTRAINT "adventures_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "level_runs" ADD CONSTRAINT "level_runs_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "level_runs" ADD CONSTRAINT "level_runs_adventure_id_adventures_id_fk" FOREIGN KEY ("adventure_id") REFERENCES "public"."adventures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_tokens" ADD CONSTRAINT "player_tokens_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "adventures_player_id_status_idx" ON "adventures" USING btree ("player_id","status");--> statement-breakpoint
CREATE INDEX "adventures_completed_total_ticks_idx" ON "adventures" USING btree ("total_ticks") WHERE "adventures"."status" = 'completed';--> statement-breakpoint
CREATE UNIQUE INDEX "level_runs_adventure_id_position_idx" ON "level_runs" USING btree ("adventure_id","position");--> statement-breakpoint
CREATE INDEX "level_runs_player_id_idx" ON "level_runs" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "level_runs_level_id_ticks_idx" ON "level_runs" USING btree ("level_id","ticks") WHERE "level_runs"."status" <> 'rejected';--> statement-breakpoint
CREATE INDEX "player_tokens_player_id_idx" ON "player_tokens" USING btree ("player_id");