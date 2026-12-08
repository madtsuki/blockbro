import { createTestDatabase, type TestDatabase } from "@blockbro/db/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HttpError } from "../http/errors.js";
import { insertPlayer, type TestPlayer } from "../test/fixtures.js";
import { authenticate, authenticateOptional } from "./authenticate.js";
import { generateToken, hashSecret } from "./tokens.js";

describe("authenticate", () => {
  let database: TestDatabase;
  let player: TestPlayer;

  beforeAll(async () => {
    database = await createTestDatabase();
    player = await insertPlayer(database.db);
  });

  afterAll(async () => {
    await database.close();
  });

  async function statusFor(header: string | undefined): Promise<number | undefined> {
    try {
      await authenticate(database.db, header);
      return undefined;
    } catch (error) {
      return error instanceof HttpError ? error.statusCode : -1;
    }
  }

  it("signs in the token's player", async () => {
    const scope = await authenticate(database.db, player.authorization);
    expect(scope.playerId).toBe(player.id);
  });

  it("answers 401 for a missing, malformed or unknown token", async () => {
    expect(await statusFor(undefined)).toBe(401);
    expect(await statusFor(player.token)).toBe(401);
    expect(await statusFor("Bearer short")).toBe(401);
    expect(await statusFor(`Bearer ${generateToken()}`)).toBe(401);
    // The database keeps only the hash; sending the hash is not the token.
    expect(await statusFor(`Bearer ${hashSecret(player.token)}`)).toBe(401);
  });

  it("is optional only when no header is sent", async () => {
    expect(await authenticateOptional(database.db, undefined)).toBeUndefined();
    expect((await authenticateOptional(database.db, player.authorization))?.playerId).toBe(player.id);
    await expect(authenticateOptional(database.db, "Bearer nope")).rejects.toThrow(HttpError);
  });
});
