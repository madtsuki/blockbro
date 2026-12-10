import type { z } from "zod";
import {
  adventureParamsSchema,
  adventureResponseSchema,
  listAdventuresQuerySchema,
  listAdventuresResponseSchema,
  uploadLevelRunRequestSchema,
  uploadLevelRunResponseSchema,
} from "./adventures.js";
import {
  healthResponseSchema,
  madtsukiDeviceResponseSchema,
  madtsukiPollRequestSchema,
  madtsukiPollResponseSchema,
  steamLoginRequestSchema,
  steamLoginResponseSchema,
} from "./auth.js";
import {
  adventureLeaderboardResponseSchema,
  leaderboardQuerySchema,
  levelLeaderboardParamsSchema,
  levelLeaderboardResponseSchema,
  levelRunLogParamsSchema,
  levelRunLogResponseSchema,
} from "./leaderboards.js";
import {
  createPlayerResponseSchema,
  playerParamsSchema,
  playerResponseSchema,
  publicPlayerResponseSchema,
  recoverPlayerRequestSchema,
  recoverPlayerResponseSchema,
  recoveryCodeResponseSchema,
  updatePlayerRequestSchema,
} from "./players.js";

/**
 * Every endpoint of the API, for the server's route table, the Godot client's DTOs and the docs.
 * `auth`: `bearer` needs `Authorization: Bearer <token>` (401 without); `optional` reads it when
 * sent. Errors use `errorResponseSchema` with the HTTP status as the truth.
 */
export interface Endpoint {
  readonly method: "GET" | "POST" | "PATCH" | "DELETE";
  readonly path: string;
  readonly auth: "none" | "bearer" | "optional";
  readonly params?: z.ZodType;
  readonly query?: z.ZodType;
  readonly body?: z.ZodType;
  /** Undefined for 204 No Content. */
  readonly response?: z.ZodType;
  readonly status: 200 | 201 | 204;
  /** Writes are rate limited per player and per IP (429 with Retry-After). */
  readonly rateLimited: boolean;
}

export const ENDPOINTS = {
  health: { method: "GET", path: "/health", auth: "none", response: healthResponseSchema, status: 200, rateLimited: false },
  createPlayer: { method: "POST", path: "/v1/players", auth: "none", response: createPlayerResponseSchema, status: 201, rateLimited: true },
  recoverPlayer: {
    method: "POST",
    path: "/v1/players/recover",
    auth: "none",
    body: recoverPlayerRequestSchema,
    response: recoverPlayerResponseSchema,
    status: 200,
    rateLimited: true,
  },
  getMe: { method: "GET", path: "/v1/players/me", auth: "bearer", response: playerResponseSchema, status: 200, rateLimited: false },
  updateMe: {
    method: "PATCH",
    path: "/v1/players/me",
    auth: "bearer",
    body: updatePlayerRequestSchema,
    response: playerResponseSchema,
    status: 200,
    rateLimited: true,
  },
  newRecoveryCode: {
    method: "POST",
    path: "/v1/players/me/recovery-code",
    auth: "bearer",
    response: recoveryCodeResponseSchema,
    status: 200,
    rateLimited: true,
  },
  deleteMe: { method: "DELETE", path: "/v1/players/me", auth: "bearer", status: 204, rateLimited: true },
  getPlayer: {
    method: "GET",
    path: "/v1/players/:playerId",
    auth: "none",
    params: playerParamsSchema,
    response: publicPlayerResponseSchema,
    status: 200,
    rateLimited: false,
  },
  startAdventure: { method: "POST", path: "/v1/adventures", auth: "bearer", response: adventureResponseSchema, status: 201, rateLimited: true },
  listAdventures: {
    method: "GET",
    path: "/v1/adventures",
    auth: "bearer",
    query: listAdventuresQuerySchema,
    response: listAdventuresResponseSchema,
    status: 200,
    rateLimited: false,
  },
  getAdventure: {
    method: "GET",
    path: "/v1/adventures/:adventureId",
    auth: "bearer",
    params: adventureParamsSchema,
    response: adventureResponseSchema,
    status: 200,
    rateLimited: false,
  },
  abandonAdventure: {
    method: "DELETE",
    path: "/v1/adventures/:adventureId",
    auth: "bearer",
    params: adventureParamsSchema,
    status: 204,
    rateLimited: true,
  },
  uploadLevelRun: {
    method: "POST",
    path: "/v1/adventures/:adventureId/level-runs",
    auth: "bearer",
    params: adventureParamsSchema,
    body: uploadLevelRunRequestSchema,
    response: uploadLevelRunResponseSchema,
    status: 201,
    rateLimited: true,
  },
  levelLeaderboard: {
    method: "GET",
    path: "/v1/leaderboards/levels/:levelId",
    auth: "optional",
    params: levelLeaderboardParamsSchema,
    query: leaderboardQuerySchema,
    response: levelLeaderboardResponseSchema,
    status: 200,
    rateLimited: false,
  },
  adventureLeaderboard: {
    method: "GET",
    path: "/v1/leaderboards/adventure",
    auth: "optional",
    query: leaderboardQuerySchema,
    response: adventureLeaderboardResponseSchema,
    status: 200,
    rateLimited: false,
  },
  levelRunLog: {
    method: "GET",
    path: "/v1/level-runs/:levelRunId/log",
    auth: "none",
    params: levelRunLogParamsSchema,
    response: levelRunLogResponseSchema,
    status: 200,
    rateLimited: false,
  },
  /** Only when the server has STEAM_WEB_API_KEY; otherwise 404. */
  steamLogin: {
    method: "POST",
    path: "/v1/auth/steam",
    auth: "none",
    body: steamLoginRequestSchema,
    response: steamLoginResponseSchema,
    status: 200,
    rateLimited: true,
  },
  /** Only when the server has MADTSUKI_CLIENT_ID and MADTSUKI_CLIENT_SECRET; otherwise 404. */
  startMadtsukiDevice: {
    method: "POST",
    path: "/v1/auth/madtsuki/device",
    auth: "optional",
    response: madtsukiDeviceResponseSchema,
    status: 200,
    rateLimited: true,
  },
  /** Only when the server has MADTSUKI_CLIENT_ID and MADTSUKI_CLIENT_SECRET; otherwise 404. */
  pollMadtsukiDevice: {
    method: "POST",
    path: "/v1/auth/madtsuki/device/poll",
    auth: "optional",
    body: madtsukiPollRequestSchema,
    response: madtsukiPollResponseSchema,
    status: 200,
    rateLimited: true,
  },
} as const satisfies Record<string, Endpoint>;

export type EndpointName = keyof typeof ENDPOINTS;
