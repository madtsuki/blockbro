import { madtsukiPollRequestSchema, type MadtsukiPollResponse } from "@blockbro/contracts";
import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { authenticateOptional } from "../auth/authenticate.js";
import { MadtsukiTokenError, MadtsukiUnavailableError, type MadtsukiClient, type MadtsukiVerifier } from "../auth/madtsuki.js";
import { generateToken, hashSecret } from "../auth/tokens.js";
import { claimPoll, deleteDeviceRequest, deleteExpiredDeviceRequests, saveDeviceRequest, slowDown } from "../data/madtsukiDeviceRequests.js";
import { PlayerScope } from "../data/playerScope.js";
import { playerProgress, signInMadtsukiPlayer } from "../data/players.js";
import { displayNameFrom } from "../domain/displayNames.js";
import { conflict, HttpError, notFound, unauthorized } from "../http/errors.js";
import { parseRequest } from "../http/parse.js";
import { addRoute } from "../http/route.js";
import { toPlayer } from "../presenters.js";
import type { RouteContext } from "./context.js";

export interface MadtsukiServices {
  readonly client: MadtsukiClient;
  readonly verifier: MadtsukiVerifier;
}

/**
 * Sign-in with madtsuki.com (docs/MIGRATION.md D6) through its device flow, with the server as
 * BlockBro's OAuth client, so the game holds no madtsuki client details:
 *
 * - POST /v1/auth/madtsuki/device asks madtsuki.com for a code, keeps the device code and gives
 *   the game the user code, the page to enter it at and an opaque request id.
 * - POST /v1/auth/madtsuki/device/poll asks madtsuki.com whether the player has approved it. Once
 *   they have, it signs in the player linked to that madtsuki account (created the first time with
 *   the account's name, cleaned up, or a generated one) and returns a BlockBro token.
 *
 * Started with a bearer token, the same flow links the madtsuki account to that guest or Steam
 * player instead; its polls must carry the same token. 409 when the madtsuki account already has a
 * player or this player has another one: accounts are never merged.
 *
 * Registered only when the server has a madtsuki client id and secret; otherwise both paths 404.
 */
export function madtsukiRoutes(app: FastifyInstance, { db, limiter }: RouteContext, { client, verifier }: MadtsukiServices): void {
  addRoute(app, "startMadtsukiDevice", async (request) => {
    const me = await authenticateOptional(db, request.headers.authorization);
    await limiter.take("startMadtsukiDevice", request.ip, me?.playerId);
    const now = new Date();
    await deleteExpiredDeviceRequests(db, now);
    const device = await askMadtsuki(() => client.startDevice(), request.log);
    const requestId = generateToken();
    await saveDeviceRequest(db, {
      requestHash: hashSecret(requestId),
      deviceCode: device.deviceCode,
      playerId: me?.playerId ?? null,
      intervalSeconds: device.interval,
      expiresAt: new Date(now.getTime() + device.expiresIn * 1000),
    });
    return {
      userCode: device.userCode,
      verificationUri: device.verificationUri,
      verificationUriComplete: device.verificationUriComplete,
      interval: device.interval,
      expiresIn: device.expiresIn,
      requestId,
    };
  });

  addRoute(app, "pollMadtsukiDevice", async (request): Promise<MadtsukiPollResponse> => {
    const me = await authenticateOptional(db, request.headers.authorization);
    await limiter.take("pollMadtsukiDevice", request.ip, me?.playerId);
    const { requestId } = parseRequest(madtsukiPollRequestSchema, request.body, "body");
    const requestHash = hashSecret(requestId);
    const claim = await claimPoll(db, requestHash, me?.playerId, new Date());
    switch (claim.kind) {
      case "missing":
        throw notFound("No such madtsuki sign-in. It may have ended; start again.");
      case "expired":
        return { status: "expired" };
      case "too_soon":
        return { status: "slow_down", interval: claim.interval };
      case "ready":
        break;
      default: {
        const unexpected: never = claim;
        throw new Error(`unknown poll claim ${String(unexpected)}`);
      }
    }
    const answer = await askMadtsuki(() => client.poll(claim.request.deviceCode), request.log);
    switch (answer.outcome) {
      case "pending":
        return { status: "pending", interval: claim.request.intervalSeconds };
      case "slow_down":
        return { status: "slow_down", interval: await slowDown(db, requestHash) };
      case "denied":
        await deleteDeviceRequest(db, requestHash);
        return { status: "denied" };
      case "expired":
        await deleteDeviceRequest(db, requestHash);
        return { status: "expired" };
      case "token":
        // madtsuki.com has spent the device code: the request is over whatever happens next.
        await deleteDeviceRequest(db, requestHash);
        break;
      default: {
        const unexpected: never = answer;
        throw new Error(`unknown device poll outcome ${String(unexpected)}`);
      }
    }
    const identity = await askMadtsuki(() => verifier.verify(answer.accessToken), request.log);
    if (me === undefined) {
      const row = await signInMadtsukiPlayer(db, identity.userId, displayNameFrom(identity.name));
      const token = generateToken();
      await new PlayerScope(db, row.id).addToken(hashSecret(token));
      return { status: "signed_in", player: toPlayer(row, await playerProgress(db, row.id)), token };
    }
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
    return { status: "linked", player: toPlayer(row, await playerProgress(db, row.id)) };
  });
}

/**
 * Runs a call to madtsuki.com. Its faults answer 502 and are logged: they are never the player's.
 * That includes an access token madtsuki.com has just issued failing the check, which means the
 * server's settings (issuer, audience, client id) do not match madtsuki.com's.
 */
async function askMadtsuki<Result>(call: () => Promise<Result>, log: FastifyBaseLogger): Promise<Result> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof MadtsukiUnavailableError || error instanceof MadtsukiTokenError) {
      log.error({ err: error }, "madtsuki: request failed");
      throw new HttpError(502, "internal", "madtsuki.com could not be asked; try again.");
    }
    throw error;
  }
}
