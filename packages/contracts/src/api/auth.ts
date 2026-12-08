import { z } from "zod";
import { playerSchema, tokenSchema } from "./players.js";

/**
 * POST /v1/auth/steam: sign in with a Steam session ticket (desktop builds). Exists only when the
 * server has a Steam Web API key. Signs in the player linked to that Steam account, creating one
 * the first time.
 */
export const steamLoginRequestSchema = z.strictObject({
  /** The ticket from `GetAuthTicketForWebApi("blockbro")`, hex encoded. */
  ticket: z.string().min(2).max(8192).regex(/^[0-9a-fA-F]+$/, "Expected a hex encoded ticket"),
});

export const steamLoginResponseSchema = z.strictObject({
  player: playerSchema,
  token: tokenSchema,
});

/** GET /health */
export const healthResponseSchema = z.strictObject({
  status: z.literal("ok"),
});
