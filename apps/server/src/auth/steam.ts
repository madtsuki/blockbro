// undici's own fetch rather than the global one: Vercel's type check sees the global Response as an
// empty type, so `ok`, `status` and `text()` did not exist on it there.
import { fetch } from "undici";
import { z } from "zod";

/**
 * Steam ticket sign-in, ported from the Unity-era API (`api/src/auth/steam.ts`). The client gets a
 * ticket from `GetAuthTicketForWebApi(STEAM_TICKET_IDENTITY)`; the server asks Steam who it
 * belongs to.
 */
export const STEAM_TICKET_IDENTITY = "blockbro";
export const STEAM_API_BASE_URL = "https://api.steampowered.com";
/** BlockBro's Steam app id. */
export const STEAM_APP_ID = 2506350;

/** Steam answered and refused the ticket (the server answers 401). Any other failure means Steam
 * could not be asked. */
export class SteamTicketError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SteamTicketError";
  }
}

const steamAuthResponseSchema = z.object({
  response: z.object({
    params: z
      .object({
        result: z.string().optional(),
        steamid: z.string().optional(),
        publisherbanned: z.boolean().optional(),
      })
      .optional(),
    error: z
      .object({
        errorcode: z.number(),
        errordesc: z.string(),
      })
      .optional(),
  }),
});

/** Returns the Steam id the ticket belongs to, or throws. */
export async function authenticateTicket(
  ticketHex: string,
  apiKey: string,
  appId: number,
  baseUrl = STEAM_API_BASE_URL,
): Promise<string> {
  if (!ticketHex) {
    throw new SteamTicketError("missing steam ticket");
  }
  if (!apiKey) {
    throw new Error("STEAM_WEB_API_KEY is not set");
  }

  const url = new URL("/ISteamUserAuth/AuthenticateUserTicket/v1/", baseUrl);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("appid", String(appId));
  url.searchParams.set("ticket", ticketHex);
  url.searchParams.set("identity", STEAM_TICKET_IDENTITY);

  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`steam auth http ${response.status}: ${body}`);
  }

  return parseSteamAuthBody(body);
}

export function parseSteamAuthBody(body: string): string {
  const parsed = steamAuthResponseSchema.parse(JSON.parse(body));
  if (parsed.response.error) {
    throw new SteamTicketError(`steam auth error ${parsed.response.error.errorcode}: ${parsed.response.error.errordesc}`);
  }

  const steamId = parsed.response.params?.steamid;
  if (parsed.response.params?.result !== "OK" || !steamId) {
    throw new SteamTicketError("steam ticket was not accepted");
  }
  if (parsed.response.params.publisherbanned) {
    throw new SteamTicketError("steam account is publisher banned");
  }

  return steamId;
}
