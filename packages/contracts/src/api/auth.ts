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

/** A madtsuki.com OAuth access token: a JWT, so three base64url parts. */
export const madtsukiAccessTokenSchema = z
  .string()
  .max(8192)
  .regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/, "Expected a JWT access token");

/**
 * POST /v1/auth/madtsuki: sign in with a madtsuki.com account. The game gets the access token from
 * madtsuki.com's device flow (resource `https://blockbro.madtsuki.com`). Exists only when the server
 * is configured for madtsuki. Signs in the player linked to that madtsuki account, creating one the
 * first time.
 */
export const madtsukiLoginRequestSchema = z.strictObject({
  accessToken: madtsukiAccessTokenSchema,
});

export const madtsukiLoginResponseSchema = z.strictObject({
  player: playerSchema,
  token: tokenSchema,
});

/**
 * POST /v1/players/me/madtsuki: link a madtsuki.com account to the signed-in player. 409 when that
 * madtsuki account already belongs to another player, or this player is linked to another one;
 * accounts are never merged.
 */
export const linkMadtsukiRequestSchema = z.strictObject({
  accessToken: madtsukiAccessTokenSchema,
});

/** GET /health */
export const healthResponseSchema = z.strictObject({
  status: z.literal("ok"),
});
