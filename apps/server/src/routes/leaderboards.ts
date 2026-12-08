import { getLevel, leaderboardQuerySchema, levelLeaderboardParamsSchema, levelRunLogParamsSchema } from "@blockbro/contracts";
import type { FastifyInstance } from "fastify";
import { authenticateOptional } from "../auth/authenticate.js";
import { adventureLeaderboard, levelLeaderboard, levelRunLog } from "../data/leaderboards.js";
import { notFound } from "../http/errors.js";
import { parseRequest } from "../http/parse.js";
import { addRoute } from "../http/route.js";
import type { RouteContext } from "./context.js";

/** Public boards; a signed-in player also gets their own entry as `me`. A listed level run's log is
 * public too, for racing it as a ghost. */
export function leaderboardRoutes(app: FastifyInstance, { db }: RouteContext): void {
  addRoute(app, "levelLeaderboard", async (request) => {
    const me = await authenticateOptional(db, request.headers.authorization);
    const { levelId } = parseRequest(levelLeaderboardParamsSchema, request.params, "params");
    const page = parseRequest(leaderboardQuerySchema, request.query, "query");
    if (getLevel(levelId) === undefined) {
      throw notFound(`There is no level "${levelId}".`);
    }
    return { level: levelId, ...(await levelLeaderboard(db, levelId, page, me?.playerId)) };
  });

  addRoute(app, "adventureLeaderboard", async (request) => {
    const me = await authenticateOptional(db, request.headers.authorization);
    const page = parseRequest(leaderboardQuerySchema, request.query, "query");
    return adventureLeaderboard(db, page, me?.playerId);
  });

  addRoute(app, "levelRunLog", async (request) => {
    const { levelRunId } = parseRequest(levelRunLogParamsSchema, request.params, "params");
    const found = await levelRunLog(db, levelRunId);
    if (found === undefined) {
      throw notFound("No level run with that id.");
    }
    return found;
  });
}
