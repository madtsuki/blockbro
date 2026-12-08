import { createPlayerResponseSchema, type ErrorCode, errorResponseSchema } from "@blockbro/contracts";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { expect } from "vitest";

let addressCount = 0;

/** A new client address, so per-address limits on sign-up do not trip across tests. */
export function testAddress(): string {
  addressCount += 1;
  return `10.${Math.floor(addressCount / 65_536) % 256}.${Math.floor(addressCount / 256) % 256}.${addressCount % 256}`;
}

export interface Guest {
  readonly id: string;
  readonly token: string;
  readonly authorization: string;
  readonly recoveryCode: string;
  readonly address: string;
}

/** POST /v1/players, from a fresh address. */
export async function createGuest(app: FastifyInstance): Promise<Guest> {
  const address = testAddress();
  const response = await app.inject({ method: "POST", url: "/v1/players", remoteAddress: address });
  expect(response.statusCode).toBe(201);
  const body = createPlayerResponseSchema.parse(response.json());
  return { id: body.player.id, token: body.token, authorization: `Bearer ${body.token}`, recoveryCode: body.recoveryCode, address };
}

export interface RunLogOptions {
  /** The level the header names. */
  readonly level: string;
  /** Ticks played: the end record's tick. */
  readonly endTick: number;
  readonly result?: string;
}

/** A run log as `RunLog.to_ndjson()` writes it (apps/blockbro/src/runlog/run_log.gd). */
export function runLog({ level, endTick, result = "cleared" }: RunLogOptions): string {
  const header = {
    type: "header",
    format: 1,
    game_version: "0.1.0",
    commit: "test",
    sim_version: 1,
    tuning_hash: "0123456789abcdef",
    level,
    level_hash: "fedcba9876543210",
    seed: 1,
    platform: "Linux",
  };
  const records = [
    { type: "input", tick: 0, mask: 2 },
    { type: "ev", tick: Math.min(12, endTick), name: "player_jumped", data: {} },
    { type: "input", tick: Math.max(0, endTick - 1), mask: 32 },
  ];
  const end = { type: "end", tick: endTick, result, hash: "aabbccdd00112233" };
  return [header, ...records, end].map((record) => JSON.stringify(record)).join("\n") + "\n";
}

/** An upload body for a cleared level whose log is exactly `ticks` long. */
export function levelRunUpload(level: string, exit: number, ticks: number) {
  return { level, exit, ticks, log: runLog({ level, endTick: ticks }) };
}

/** Asserts an error response's status and code and returns its message. */
export function expectError(response: LightMyRequestResponse, status: number, code: ErrorCode): string {
  expect(response.statusCode, response.body).toBe(status);
  const body = errorResponseSchema.parse(response.json());
  expect(body.error.code).toBe(code);
  return body.error.message;
}
