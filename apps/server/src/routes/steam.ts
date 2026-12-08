import { steamLoginRequestSchema } from "@blockbro/contracts";
import type { FastifyInstance } from "fastify";
import { authenticateTicket, STEAM_API_BASE_URL, SteamTicketError } from "../auth/steam.js";
import { generateToken, hashSecret } from "../auth/tokens.js";
import { PlayerScope } from "../data/playerScope.js";
import { playerProgress, signInSteamPlayer } from "../data/players.js";
import { generateDisplayName } from "../domain/displayNames.js";
import { HttpError, unauthorized } from "../http/errors.js";
import { parseRequest } from "../http/parse.js";
import { addRoute } from "../http/route.js";
import { toPlayer } from "../presenters.js";
import type { RouteContext } from "./context.js";

export interface SteamOptions {
  readonly webApiKey: string;
  readonly appId: number;
  /** Steam's Web API; tests point it at a local server. */
  readonly apiBaseUrl?: string;
}

/**
 * POST /v1/auth/steam for desktop builds: Steam vouches for a session ticket and the player linked
 * to that Steam account signs in, created the first time. Registered only when the server has a
 * Steam Web API key; without one the path answers 404.
 */
export function steamRoutes(app: FastifyInstance, { db, limiter }: RouteContext, steam: SteamOptions): void {
  addRoute(app, "steamLogin", async (request) => {
    await limiter.take("steamLogin", request.ip);
    const { ticket } = parseRequest(steamLoginRequestSchema, request.body, "body");
    let steamId: string;
    try {
      steamId = await authenticateTicket(ticket, steam.webApiKey, steam.appId, steam.apiBaseUrl ?? STEAM_API_BASE_URL);
    } catch (error) {
      if (error instanceof SteamTicketError) {
        throw unauthorized("Steam did not accept that ticket.");
      }
      request.log.error({ err: error }, "steam: ticket check failed");
      throw new HttpError(502, "internal", "Steam could not be asked; try again.");
    }
    const row = await signInSteamPlayer(db, steamId, generateDisplayName());
    const token = generateToken();
    await new PlayerScope(db, row.id).addToken(hashSecret(token));
    return { player: toPlayer(row, await playerProgress(db, row.id)), token };
  });
}
