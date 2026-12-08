import {
  playerParamsSchema,
  recoverPlayerRequestSchema,
  updatePlayerRequestSchema,
} from "@blockbro/contracts";
import type { FastifyInstance } from "fastify";
import { authenticate } from "../auth/authenticate.js";
import { generateRecoveryCode, hashRecoveryCode } from "../auth/recoveryCodes.js";
import { generateToken, hashSecret } from "../auth/tokens.js";
import { PlayerScope } from "../data/playerScope.js";
import { createGuest, findPlayer, findPlayerByRecoveryCodeHash, playerProgress } from "../data/players.js";
import { generateDisplayName } from "../domain/displayNames.js";
import { notFound, unauthorized } from "../http/errors.js";
import { parseRequest } from "../http/parse.js";
import { addRoute } from "../http/route.js";
import { toPlayer, toPublicPlayer } from "../presenters.js";
import type { RouteContext } from "./context.js";

/** Guest accounts (docs/MIGRATION.md D6), recovery codes and profiles. */
export function playerRoutes(app: FastifyInstance, { db, limiter }: RouteContext): void {
  async function ownProfile(me: PlayerScope) {
    const row = await me.player();
    if (row === undefined) {
      throw unauthorized("That player no longer exists.");
    }
    return toPlayer(row, await playerProgress(db, me.playerId));
  }

  addRoute(app, "createPlayer", async (request) => {
    await limiter.take("createPlayer", request.ip);
    const token = generateToken();
    const recovery = generateRecoveryCode();
    const row = await createGuest(db, { displayName: generateDisplayName(), recoveryCodeHash: recovery.hash, tokenHash: hashSecret(token) });
    return { player: toPlayer(row, await playerProgress(db, row.id)), token, recoveryCode: recovery.code };
  });

  addRoute(app, "recoverPlayer", async (request) => {
    await limiter.take("recoverPlayer", request.ip);
    const { recoveryCode } = parseRequest(recoverPlayerRequestSchema, request.body, "body");
    const row = await findPlayerByRecoveryCodeHash(db, hashRecoveryCode(recoveryCode));
    if (row === undefined) {
      throw unauthorized("Unknown recovery code.");
    }
    const token = generateToken();
    await new PlayerScope(db, row.id).addToken(hashSecret(token));
    return { player: toPlayer(row, await playerProgress(db, row.id)), token };
  });

  addRoute(app, "getMe", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    return { player: await ownProfile(me) };
  });

  addRoute(app, "updateMe", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    await limiter.take("updateMe", request.ip, me.playerId);
    const { displayName } = parseRequest(updatePlayerRequestSchema, request.body, "body");
    await me.rename(displayName);
    return { player: await ownProfile(me) };
  });

  addRoute(app, "newRecoveryCode", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    await limiter.take("newRecoveryCode", request.ip, me.playerId);
    const recovery = generateRecoveryCode();
    await me.replaceRecoveryCodeHash(recovery.hash);
    return { recoveryCode: recovery.code };
  });

  addRoute(app, "deleteMe", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    await limiter.take("deleteMe", request.ip, me.playerId);
    await me.deletePlayer();
    return undefined;
  });

  addRoute(app, "getPlayer", async (request) => {
    const { playerId } = parseRequest(playerParamsSchema, request.params, "params");
    const row = await findPlayer(db, playerId);
    if (row === undefined) {
      throw notFound("No player with that id.");
    }
    return { player: toPublicPlayer(row, await playerProgress(db, row.id)) };
  });
}
