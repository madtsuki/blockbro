/**
 * Reading the server (apps/server) from the website's server components: the leaderboards and
 * public player pages. Answers are checked against packages/contracts, so a server change that
 * breaks them shows as "unavailable" instead of a broken page. Never called from the browser.
 */

import {
  adventureLeaderboardResponseSchema,
  levelLeaderboardResponseSchema,
  publicPlayerResponseSchema,
  type LeaderboardEntry,
  type PublicPlayer,
} from "@blockbro/contracts";

/** Rows on one leaderboard page. */
export const PAGE_SIZE = 50;

/** Seconds a page of the leaderboards may be served from cache before it is fetched again. */
export const REVALIDATE_SECONDS = 60;

/** Why there is nothing to show: no server set, the server not there, or not found. */
export type Unavailable = "offline" | "not_found" | "error";

export type ApiAnswer<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly reason: Unavailable };

/** A schema from packages/contracts, as far as reading an answer needs. */
export interface Checker<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false };
}

export interface Board {
  readonly entries: readonly LeaderboardEntry[];
  readonly total: number;
}

/** The server's base URL from `BLOCKBRO_API_URL`, without a trailing slash; undefined when unset. */
export function apiBase(value: string | undefined = process.env.BLOCKBRO_API_URL): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.replace(/\/+$/, "") : undefined;
}

/** The query for page `page` (1-based) of a board. */
export function pageQuery(page: number): string {
  const safe = Number.isInteger(page) && page > 0 ? page : 1;
  return `limit=${PAGE_SIZE}&offset=${(safe - 1) * PAGE_SIZE}`;
}

/** GETs `path` from the server and checks the answer with `schema`. */
export async function getFromApi<T>(
  path: string,
  schema: Checker<T>,
  fetcher: typeof fetch = fetch,
  base: string | undefined = apiBase(),
): Promise<ApiAnswer<T>> {
  if (base === undefined) {
    return { ok: false, reason: "offline" };
  }
  let response: Response;
  try {
    response = await fetcher(`${base}${path}`, {
      headers: { accept: "application/json" },
      next: { revalidate: REVALIDATE_SECONDS },
    });
  } catch {
    return { ok: false, reason: "offline" };
  }
  if (response.status === 404) {
    return { ok: false, reason: "not_found" };
  }
  if (!response.ok) {
    return { ok: false, reason: "error" };
  }
  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, reason: "error" };
}

export async function getAdventureBoard(page: number, fetcher?: typeof fetch): Promise<ApiAnswer<Board>> {
  return getFromApi(`/v1/leaderboards/adventure?${pageQuery(page)}`, adventureLeaderboardResponseSchema, fetcher);
}

export async function getLevelBoard(level: string, page: number, fetcher?: typeof fetch): Promise<ApiAnswer<Board>> {
  const path = `/v1/leaderboards/levels/${encodeURIComponent(level)}?${pageQuery(page)}`;
  return getFromApi(path, levelLeaderboardResponseSchema, fetcher);
}

export async function getPlayer(id: string, fetcher?: typeof fetch): Promise<ApiAnswer<PublicPlayer>> {
  const answer = await getFromApi(`/v1/players/${encodeURIComponent(id)}`, publicPlayerResponseSchema, fetcher);
  return answer.ok ? { ok: true, data: answer.data.player } : answer;
}
