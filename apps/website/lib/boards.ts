/** Names, times and links for the leaderboard and player pages. Pure, so tested without a server. */

import { LEVELS, TICKS_PER_SECOND } from "@blockbro/contracts";

/** The board for the whole adventure; level boards use the level's id. */
export const ADVENTURE_BOARD = "adventure";

export interface BoardChoice {
  readonly id: string;
  readonly name: string;
}

const ADVENTURE_CHOICE: BoardChoice = { id: ADVENTURE_BOARD, name: "Adventure: Dawn to The End" };

/** The adventure board, then a board per adventure level, by name. */
export function boardChoices(): BoardChoice[] {
  const levels = Object.entries(LEVELS.levels)
    .filter(([, level]) => level.in_adventure)
    .map(([id, level]) => ({ id, name: level.name }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return [ADVENTURE_CHOICE, ...levels];
}

/** The board a `?board=` value names, or the adventure board when it names none. */
export function chooseBoard(value: string | string[] | undefined): BoardChoice {
  const wanted = Array.isArray(value) ? value[0] : value;
  return boardChoices().find((choice) => choice.id === wanted) ?? ADVENTURE_CHOICE;
}

/** A whole page number from `?page=`, at least 1. */
export function choosePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/** Ticks as minutes, seconds and hundredths, like the game's clock: 1:02.35. */
export function formatTicks(ticks: number): string {
  const centis = Math.floor((Math.max(ticks, 0) * 100) / TICKS_PER_SECOND);
  const minutes = Math.floor(centis / 6000);
  const seconds = Math.floor(centis / 100) % 60;
  const hundredths = centis % 100;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

/** The leaderboards URL for a board and page. */
export function boardHref(board: string, page = 1): string {
  const query = new URLSearchParams();
  if (board !== ADVENTURE_BOARD) {
    query.set("board", board);
  }
  if (page > 1) {
    query.set("page", String(page));
  }
  const text = query.toString();
  return text ? `/leaderboards?${text}` : "/leaderboards";
}

/** How many pages `total` rows fill. */
export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** What to say when the server cannot give a board or a player. */
export const UNAVAILABLE_MESSAGES = {
  offline: {
    title: "The leaderboards are resting",
    text: "We can’t reach the game server right now. Try again in a minute.",
  },
  not_found: { title: "Nothing here", text: "There is no such board or player." },
  error: { title: "Something went wrong", text: "The game server gave an answer we couldn’t read. Try again soon." },
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether `id` can be a player's id, so other paths are a plain 404 without asking the server. */
export function isPlayerId(id: string): boolean {
  return UUID.test(id);
}
