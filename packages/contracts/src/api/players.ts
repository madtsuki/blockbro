import { z } from "zod";
import { displayNameSchema } from "../displayName.js";
import { normalizeRecoveryCode, RECOVERY_CODE_ALPHABET, RECOVERY_CODE_GROUP } from "../recoveryCode.js";
import { MAX_PLAYER_LEVEL } from "../xp.js";
import { countSchema, timestampSchema, uuidSchema } from "./common.js";

/** A bearer token: `Authorization: Bearer <token>`. Shown once; the server keeps only a hash. */
export const tokenSchema = z.string().min(32).max(128);

/** A recovery code as the server shows it: `7K3QM-X0V9D-PA2RT-H6WNB`. */
export const recoveryCodeSchema = z
  .string()
  .regex(new RegExp(`^[${RECOVERY_CODE_ALPHABET}]{${RECOVERY_CODE_GROUP}}(?:-[${RECOVERY_CODE_ALPHABET}]{${RECOVERY_CODE_GROUP}}){3}$`));

export const playerStatsSchema = z.strictObject({
  adventuresStarted: countSchema,
  adventuresCompleted: countSchema,
  /** The fastest completed adventure run, in ticks; null before the first. */
  bestAdventureTicks: z.number().int().min(1).nullable(),
  /** Ticks across every completed adventure run. */
  totalAdventureTicks: countSchema,
  /** XP from the most recently completed adventure run; null before the first. */
  lastAdventureXp: countSchema.nullable(),
  levelRunsUploaded: countSchema,
  /** Different levels cleared at least once. */
  levelsCleared: countSchema,
});

/** What anyone can see about a player. */
export const publicPlayerSchema = z.strictObject({
  id: uuidSchema,
  displayName: z.string(),
  createdAt: timestampSchema,
  /** XP banked from completed adventure runs. */
  xp: countSchema,
  level: z.number().int().min(1).max(MAX_PLAYER_LEVEL),
  /** The XP bar for the current level runs from levelStartXp to levelEndXp. */
  levelStartXp: countSchema,
  levelEndXp: countSchema,
  stats: playerStatsSchema,
});

/** The signed-in player's own profile. */
export const playerSchema = z.strictObject({
  ...publicPlayerSchema.shape,
  hasRecoveryCode: z.boolean(),
  steamLinked: z.boolean(),
  /** Signed in with, or linked to, a madtsuki.com account. */
  madtsukiLinked: z.boolean(),
});

export type PlayerStats = z.infer<typeof playerStatsSchema>;
export type PublicPlayer = z.infer<typeof publicPlayerSchema>;
export type Player = z.infer<typeof playerSchema>;

/** POST /v1/players: a new guest account (no body). */
export const createPlayerResponseSchema = z.strictObject({
  player: playerSchema,
  token: tokenSchema,
  /** Shown once. Restores this account on another device. */
  recoveryCode: recoveryCodeSchema,
});

/** POST /v1/players/recover */
export const recoverPlayerRequestSchema = z.strictObject({
  recoveryCode: z
    .string()
    .max(64)
    .transform((text, context) => {
      const canonical = normalizeRecoveryCode(text);
      if (canonical === undefined) {
        context.addIssue({ code: "custom", message: "Not a recovery code" });
        return z.NEVER;
      }
      return canonical;
    }),
});

export const recoverPlayerResponseSchema = z.strictObject({
  player: playerSchema,
  token: tokenSchema,
});

/** PATCH /v1/players/me */
export const updatePlayerRequestSchema = z.strictObject({
  displayName: displayNameSchema,
});

/** GET and PATCH /v1/players/me */
export const playerResponseSchema = z.strictObject({
  player: playerSchema,
});

/** POST /v1/players/me/recovery-code: a new code; the old one stops working. */
export const recoveryCodeResponseSchema = z.strictObject({
  recoveryCode: recoveryCodeSchema,
});

/** GET /v1/players/:playerId */
export const playerParamsSchema = z.strictObject({
  playerId: uuidSchema,
});

export const publicPlayerResponseSchema = z.strictObject({
  player: publicPlayerSchema,
});
