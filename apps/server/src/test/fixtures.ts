import { players, playerTokens, type Database } from "@blockbro/db";
import { generateToken, hashSecret } from "../auth/tokens.js";

export interface TestPlayer {
  readonly id: string;
  readonly token: string;
  readonly authorization: string;
}

/** A player with one bearer token, straight into the database. */
export async function insertPlayer(db: Database, displayName = "PixelNova042"): Promise<TestPlayer> {
  const rows = await db.insert(players).values({ displayName }).returning({ id: players.id });
  const player = rows[0];
  if (player === undefined) {
    throw new Error("insert into players returned no row");
  }
  const token = generateToken();
  await db.insert(playerTokens).values({ playerId: player.id, tokenHash: hashSecret(token) });
  return { id: player.id, token, authorization: `Bearer ${token}` };
}
