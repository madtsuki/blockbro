import {
  adventureParamsSchema,
  LEVEL_END,
  LEVELS,
  listAdventuresQuerySchema,
  MAX_ACTIVE_ADVENTURES,
  uploadLevelRunRequestSchema,
  xpForLevelRun,
} from "@blockbro/contracts";
import type { AdventureRow } from "@blockbro/db";
import type { FastifyInstance } from "fastify";
import { authenticate } from "../auth/authenticate.js";
import type { PlayerScope } from "../data/playerScope.js";
import { addLevelResult } from "../domain/adventureProgress.js";
import { conflict, notFound, runRejected } from "../http/errors.js";
import { parseRequest } from "../http/parse.js";
import { addRoute } from "../http/route.js";
import { toAdventure, toAdventureSummary, toLevelRun } from "../presenters.js";
import { checkUpload } from "../runs/checkUpload.js";
import type { RouteContext } from "./context.js";

/** How many adventure runs GET /v1/adventures lists. */
const LIST_LIMIT = 50;

/** The adventure run an upload may add to: this player's, active, and at the level uploaded. */
function assertUploadable(adventure: AdventureRow | undefined, levelId: string): AdventureRow {
  if (adventure === undefined) {
    throw notFound("No adventure run with that id.");
  }
  if (adventure.status !== "active") {
    throw conflict(`This adventure run is ${adventure.status}.`);
  }
  if (adventure.currentLevel !== levelId) {
    throw conflict(`This adventure run is at level "${adventure.currentLevel ?? ""}", not "${levelId}".`);
  }
  return adventure;
}

async function adventureWithRuns(me: PlayerScope, adventure: AdventureRow) {
  return toAdventure(adventure, await me.levelRuns(adventure.id));
}

/**
 * Adventure runs (GDD §4): start one at the level graph's start, upload each cleared level with
 * its run log and the door taken, and the run follows the doors to the end. The verifier replays
 * each level run before it counts (docs/VERIFY.md); without one, runs are stored `unverified`.
 */
export function adventureRoutes(app: FastifyInstance, { db, limiter, runLogMaxBytes, verifier }: RouteContext): void {
  addRoute(app, "startAdventure", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    await limiter.take("startAdventure", request.ip, me.playerId);
    const adventure = await me.transaction(async (scope) => {
      await scope.lockPlayer();
      if ((await scope.countActiveAdventures()) >= MAX_ACTIVE_ADVENTURES) {
        throw conflict(`You have ${MAX_ACTIVE_ADVENTURES} adventure runs going; finish or abandon one first.`);
      }
      return scope.startAdventure(LEVELS.start);
    });
    return { adventure: toAdventure(adventure, []) };
  });

  addRoute(app, "listAdventures", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    const { status } = parseRequest(listAdventuresQuerySchema, request.query, "query");
    const rows = await me.adventures(status, LIST_LIMIT);
    return { adventures: rows.map(toAdventureSummary) };
  });

  addRoute(app, "getAdventure", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    const { adventureId } = parseRequest(adventureParamsSchema, request.params, "params");
    const adventure = await me.adventure(adventureId);
    if (adventure === undefined) {
      throw notFound("No adventure run with that id.");
    }
    return { adventure: await adventureWithRuns(me, adventure) };
  });

  addRoute(app, "abandonAdventure", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    await limiter.take("abandonAdventure", request.ip, me.playerId);
    const { adventureId } = parseRequest(adventureParamsSchema, request.params, "params");
    if (!(await me.abandonAdventure(adventureId))) {
      const adventure = await me.adventure(adventureId);
      throw adventure === undefined ? notFound("No adventure run with that id.") : conflict(`This adventure run is ${adventure.status}.`);
    }
    return undefined;
  });

  addRoute(app, "uploadLevelRun", async (request) => {
    const me = await authenticate(db, request.headers.authorization);
    await limiter.take("uploadLevelRun", request.ip, me.playerId);
    const { adventureId } = parseRequest(adventureParamsSchema, request.params, "params");
    const upload = parseRequest(uploadLevelRunRequestSchema, request.body, "body");
    const checked = checkUpload(upload, runLogMaxBytes);
    // Fail fast for a stale client before the verifier's work; checked again under the lock.
    assertUploadable(await me.adventure(adventureId), upload.level);

    const verdict = await verifier.verify({
      playerId: me.playerId,
      levelId: upload.level,
      level: checked.level,
      exit: upload.exit,
      claimedTicks: upload.ticks,
      log: upload.log,
      header: checked.header,
      end: checked.end,
    });
    if (verdict.status === "unverified" && verdict.reason !== undefined) {
      request.log.warn({ levelId: upload.level, reason: verdict.reason }, "level run left unverified");
    }

    const result = await me.transaction(async (scope) => {
      const adventure = assertUploadable(await scope.lockAdventure(adventureId), upload.level);
      const accepted = verdict.status !== "rejected";
      const levelRun = await scope.insertLevelRun({
        adventureId,
        position: await scope.nextLevelRunPosition(adventureId),
        levelId: upload.level,
        exit: upload.exit,
        nextLevel: checked.destination,
        ticks: upload.ticks,
        xp: accepted ? xpForLevelRun(checked.level, upload.ticks) : 0,
        status: verdict.status,
        rejectionReason: verdict.status === "rejected" ? verdict.reason : null,
        log: upload.log,
        logBytes: checked.logBytes,
        simVersion: checked.header.sim_version,
        gameVersion: checked.header.game_version,
        levelHash: checked.header.level_hash,
        tuningHash: checked.header.tuning_hash,
        ...(verdict.status === "verified" ? { verifiedAt: new Date() } : {}),
      });
      if (verdict.status === "rejected") {
        // Kept for review; the adventure run stays at this level.
        return { kind: "rejected", reason: verdict.reason } as const;
      }

      const reachesEnd = checked.destination === LEVEL_END;
      const { totals } = addLevelResult(
        { levelCount: adventure.levelCount, totalTicks: adventure.totalTicks, totalXp: adventure.totalXp, completed: false },
        { ticks: levelRun.ticks, xp: levelRun.xp },
        reachesEnd,
      );
      const updated = await scope.updateAdventure(adventureId, {
        status: totals.completed ? "completed" : "active",
        currentLevel: totals.completed ? null : checked.destination,
        levelCount: totals.levelCount,
        totalTicks: totals.totalTicks,
        totalXp: totals.totalXp,
        completedAt: totals.completed ? new Date() : null,
      });
      if (updated === undefined) {
        throw new Error("locked adventure run vanished");
      }
      return { kind: "accepted", levelRun, adventure: await adventureWithRuns(scope, updated) } as const;
    });

    if (result.kind === "rejected") {
      throw runRejected(`The run was rejected: ${result.reason}`);
    }
    return { levelRun: toLevelRun(result.levelRun), adventure: result.adventure };
  });
}
