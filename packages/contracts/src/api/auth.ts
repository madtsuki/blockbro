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

/** The handle the game polls a madtsuki device sign-in with: 32 random bytes, base64url. */
export const madtsukiRequestIdSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Expected a request id");

/**
 * POST /v1/auth/madtsuki/device: start signing in with a madtsuki.com account through its device
 * flow (RFC 8628). The server is madtsuki's OAuth client: it asks madtsuki.com for a code and keeps
 * the device code; the game shows the user code and polls with `requestId`. With a bearer token the
 * sign-in links the account to that player instead. Exists only when the server has a madtsuki
 * client id and secret.
 */
export const madtsukiDeviceResponseSchema = z.strictObject({
  /** What the player types at `verificationUri`, e.g. `WDJB-MJHT`. */
  userCode: z.string().min(1).max(64),
  /** Where the player approves the sign-in, e.g. `https://madtsuki.com/device`. */
  verificationUri: z.url({ protocol: /^https?$/ }),
  /** The same page with the code filled in. */
  verificationUriComplete: z.url({ protocol: /^https?$/ }),
  /** Seconds the game waits between polls. */
  interval: z.number().int().min(0).max(3600),
  /** Seconds until the code stops working. */
  expiresIn: z.number().int().min(1),
  requestId: madtsukiRequestIdSchema,
});

/**
 * POST /v1/auth/madtsuki/device/poll: whether the player has approved the code yet. Sent with the
 * same bearer token as the start when linking. 404 once the sign-in has ended or for an unknown id.
 */
export const madtsukiPollRequestSchema = z.strictObject({
  requestId: madtsukiRequestIdSchema,
});

/** Where a madtsuki device sign-in stands. `denied`, `expired`, `signed_in` and `linked` end it. */
export const madtsukiPollResponseSchema = z.discriminatedUnion("status", [
  /** Not approved yet: poll again after `interval` seconds. */
  z.strictObject({ status: z.literal("pending"), interval: z.number().int().min(0).max(3600) }),
  /** Polled too soon: wait `interval` seconds, now longer, before the next poll. */
  z.strictObject({ status: z.literal("slow_down"), interval: z.number().int().min(0).max(3600) }),
  /** The player declined on madtsuki.com. */
  z.strictObject({ status: z.literal("denied") }),
  /** The code ran out before the player approved it. */
  z.strictObject({ status: z.literal("expired") }),
  /**
   * Signed in as the player linked to that madtsuki account, created the first time with the
   * account's name (cleaned up, or a generated one).
   */
  z.strictObject({ status: z.literal("signed_in"), player: playerSchema, token: tokenSchema }),
  /**
   * The account is now linked to the signed-in player. A link answers 409 instead when the
   * madtsuki account already has a player or this player has another one: accounts never merge.
   */
  z.strictObject({ status: z.literal("linked"), player: playerSchema }),
]);

export type MadtsukiPollResponse = z.infer<typeof madtsukiPollResponseSchema>;

/** GET /health */
export const healthResponseSchema = z.strictObject({
  status: z.literal("ok"),
  /** The sign-ins this server offers besides guests, so the game shows only those. */
  signIn: z.strictObject({
    steam: z.boolean(),
    madtsuki: z.boolean(),
  }),
});
