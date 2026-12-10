ALTER TABLE "players" ADD COLUMN "madtsuki_user_id" text;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_madtsuki_user_id_unique" UNIQUE("madtsuki_user_id");