import { tokenSchema } from "@blockbro/contracts";
import { playerTokens, type Database } from "@blockbro/db";
import { eq } from "drizzle-orm";
import { PlayerScope } from "../data/playerScope.js";
import { unauthorized } from "../http/errors.js";
import { bearerToken, BearerTokenError } from "./bearer.js";
import { hashSecret } from "./tokens.js";

/**
 * The player an `Authorization: Bearer <token>` header signs in, as the scope of their own data;
 * 401 when the header is missing, malformed or names no token.
 */
export async function authenticate(db: Database, header: string | undefined): Promise<PlayerScope> {
  const token = readToken(header);
  const rows = await db
    .select({ playerId: playerTokens.playerId })
    .from(playerTokens)
    .where(eq(playerTokens.tokenHash, hashSecret(token)))
    .limit(1);
  const row = rows[0];
  if (row === undefined) {
    throw unauthorized("Unknown token. Create a player or recover one to get a new token.");
  }
  return new PlayerScope(db, row.playerId);
}

/** For endpoints that read a token when one is sent: none is fine, a bad one is still 401. */
export async function authenticateOptional(db: Database, header: string | undefined): Promise<PlayerScope | undefined> {
  return header === undefined ? undefined : authenticate(db, header);
}

function readToken(header: string | undefined): string {
  let token: string;
  try {
    token = bearerToken(header);
  } catch (error) {
    if (error instanceof BearerTokenError) {
      throw unauthorized(`Send Authorization: Bearer <token> (${error.message}).`);
    }
    throw error;
  }
  if (!tokenSchema.safeParse(token).success) {
    throw unauthorized("Malformed token.");
  }
  return token;
}
