import { linkMadtsukiRequestSchema, madtsukiLoginRequestSchema } from "@blockbro/contracts";
import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { authenticate } from "../auth/authenticate.js";
import { MadtsukiTokenError, type MadtsukiIdentity, type MadtsukiVerifier } from "../auth/madtsuki.js";
import { generateToken, hashSecret } from "../auth/tokens.js";
import { PlayerScope } from "../data/playerScope.js";
import { playerProgress, signInMadtsukiPlayer } from "../data/players.js";
import { displayNameFrom } from "../domain/displayNames.js";
import { conflict, HttpError, unauthorized } from "../http/errors.js";
import { parseRequest } from "../http/parse.js";
import { addRoute } from "../http/route.js";
import { toPlayer } from "../presenters.js";
import type { RouteContext } from "./context.js";

/**
 * Sign-in with madtsuki.com (docs/MIGRATION.md D6). The game gets an access token from
 * madtsuki.com's device flow and sends it here:
 *
 * - POST /v1/auth/madtsuki signs in the player linked to that madtsuki account, created the first
 *   time with the account's name (cleaned up, or a generated one).
 * - POST /v1/players/me/madtsuki links the account to the signed-in guest or Steam player, so the
 *   same player can sign in with madtsuki elsewhere. 409 when the madtsuki account already has a
 *   player: accounts are never merged.
 *
 * Registered only when the server is configured for madtsuki; without it both paths answer 404.
 */
export function madtsukiRoutes(app: FastifyInstance, { db, limiter }: RouteContext, verifier: MadtsukiVerifier): void {
  addRoute(app, "madtsukiLogin", async (request) => {
    await limiter.take("madtsukiLogin", request.ip);
    const { accessToken } = parseRequest(madtsukiLoginRequestSchema, request.body, "body");
    const identity = await verify(verifier, accessToken, request.log);
    const row = await signInMadtsukiPlayer(db, identity.userId, displayNameFrom(identity.name));
    const token = generateToken();
    await new PlayerScope(db, row.id).addToken(hashSecret(token));
    return { player: toPlayer(row, await playerProgress(db, row.id)), token };
  });

  addRoute(app, "linkMadtsuki", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    await limiter.take("linkMadtsuki", request.ip, me.playerId);
    const { accessToken } = parseRequest(linkMadtsukiRequestSchema, request.body, "body");
    const identity = await verify(verifier, accessToken, request.log);
    const outcome = await me.linkMadtsuki(identity.userId);
    switch (outcome) {
      case "linked":
        break;
      case "taken":
        throw conflict("That madtsuki account already has a BlockBro player. Sign in with madtsuki to play as it.");
      case "other":
        throw conflict("This player is already linked to a different madtsuki account.");
      default: {
        const unexpected: never = outcome;
        throw new Error(`unknown link outcome ${String(unexpected)}`);
      }
    }
    const row = await me.player();
    if (row === undefined) {
      throw unauthorized("That player no longer exists.");
    }
    return { player: toPlayer(row, await playerProgress(db, row.id)) };
  });
}

async function verify(verifier: MadtsukiVerifier, accessToken: string, log: FastifyBaseLogger): Promise<MadtsukiIdentity> {
  try {
    return await verifier.verify(accessToken);
  } catch (error) {
    if (error instanceof MadtsukiTokenError) {
      throw unauthorized(`madtsuki did not vouch for that token (${error.message}).`);
    }
    log.error({ err: error }, "madtsuki: token check failed");
    throw new HttpError(502, "internal", "madtsuki.com could not be asked; try again.");
  }
}
