import type { LeaderboardEntry, LevelRunLogResponse, PageQuery } from "@blockbro/contracts";
import type { Database } from "@blockbro/db";
import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";

/**
 * Leaderboards rank each player's best run: per level by level-run ticks, overall by completed
 * adventure-run total ticks. Rejected runs never count. Ties share a place (`rank()`); the earlier
 * run is listed first. Raw SQL for the window functions, with `::int` casts and ISO timestamps
 * built in SQL so every driver returns the same JSON-ready values, checked with Zod.
 */

export interface Leaderboard {
  readonly entries: LeaderboardEntry[];
  /** Players on the board. */
  readonly total: number;
  /** The signed-in player's entry; null when signed out or not on the board. */
  readonly me: LeaderboardEntry | null;
}

const ISO_UTC = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;

const entryRowSchema = z.object({
  place: z.number().int().min(1),
  player_id: z.string(),
  display_name: z.string(),
  ticks: z.number().int().min(1),
  run_id: z.string(),
  status: z.enum(["unverified", "verified"]),
  achieved_at: z.string(),
});

const entryRowsSchema = z.object({ rows: z.array(entryRowSchema) });
const totalRowsSchema = z.object({ rows: z.array(z.object({ total: z.number().int().min(0) })) });

/**
 * `with best as (one row per player: id, player_id, ticks, status, achieved), ranked as (...)`.
 * `bestRuns` must select exactly those columns, one row per player.
 */
function rankedBoard(bestRuns: SQL): SQL {
  return sql`with best as (${bestRuns}),
    ranked as (
      select best.*,
        rank() over (order by best.ticks) as place,
        row_number() over (order by best.ticks, best.achieved, best.id) as ordinal
      from best
    )`;
}

function entryColumns(): SQL {
  return sql`ranked.place::int as place, ranked.player_id, players.display_name, ranked.ticks, ranked.id as run_id,
    ranked.status, to_char(ranked.achieved at time zone 'UTC', ${sql.raw(ISO_UTC)}) as achieved_at`;
}

function toEntry(row: z.infer<typeof entryRowSchema>): LeaderboardEntry {
  return {
    place: row.place,
    player: { id: row.player_id, displayName: row.display_name },
    ticks: row.ticks,
    runId: row.run_id,
    status: row.status,
    achievedAt: row.achieved_at,
  };
}

async function readBoard(db: Database, bestRuns: SQL, page: PageQuery, playerId: string | undefined): Promise<Leaderboard> {
  const board = rankedBoard(bestRuns);
  const [entries, totals, mine] = await Promise.all([
    db.execute(sql`${board}
      select ${entryColumns()} from ranked join players on players.id = ranked.player_id
      order by ranked.ordinal limit ${page.limit} offset ${page.offset}`),
    db.execute(sql`${board} select count(*)::int as total from ranked`),
    playerId === undefined
      ? Promise.resolve({ rows: [] })
      : db.execute(sql`${board}
          select ${entryColumns()} from ranked join players on players.id = ranked.player_id
          where ranked.player_id = ${playerId}`),
  ]);
  const meRow = entryRowsSchema.parse(mine).rows[0];
  return {
    entries: entryRowsSchema.parse(entries).rows.map(toEntry),
    total: totalRowsSchema.parse(totals).rows[0]?.total ?? 0,
    me: meRow === undefined ? null : toEntry(meRow),
  };
}

/** A level's board: each player's fastest non-rejected level run of it. */
export async function levelLeaderboard(db: Database, levelId: string, page: PageQuery, playerId?: string): Promise<Leaderboard> {
  const bestRuns = sql`
    select distinct on (player_id) id, player_id, ticks, status, created_at as achieved
    from level_runs
    where level_id = ${levelId} and status <> 'rejected'
    order by player_id, ticks, created_at, id`;
  return readBoard(db, bestRuns, page, playerId);
}

/**
 * The overall board: each player's fastest completed adventure run. It counts as verified once
 * every level run in it that counts is verified (docs/MIGRATION.md phase 7).
 */
export async function adventureLeaderboard(db: Database, page: PageQuery, playerId?: string): Promise<Leaderboard> {
  const bestRuns = sql`
    select distinct on (player_id) id, player_id, total_ticks as ticks,
      case when exists (
        select 1 from level_runs where level_runs.adventure_id = adventures.id and level_runs.status = 'unverified'
      ) then 'unverified' else 'verified' end as status,
      completed_at as achieved
    from adventures
    where status = 'completed'
    order by player_id, total_ticks, completed_at, id`;
  return readBoard(db, bestRuns, page, playerId);
}

const runLogRowsSchema = z.object({
  rows: z.array(
    z.object({
      id: z.string(),
      level_id: z.string(),
      player_id: z.string(),
      display_name: z.string(),
      ticks: z.number().int().min(1),
      status: z.enum(["unverified", "verified"]),
      log: z.string(),
    }),
  ),
});

/** A level run a board may list, with its log, to race as a ghost; undefined if none or rejected. */
export async function levelRunLog(db: Database, levelRunId: string): Promise<LevelRunLogResponse | undefined> {
  const result = await db.execute(sql`
    select level_runs.id, level_runs.level_id, level_runs.player_id, players.display_name,
      level_runs.ticks, level_runs.status, level_runs.log
    from level_runs join players on players.id = level_runs.player_id
    where level_runs.id = ${levelRunId} and level_runs.status <> 'rejected'`);
  const row = runLogRowsSchema.parse(result).rows[0];
  if (row === undefined) {
    return undefined;
  }
  return {
    levelRun: {
      id: row.id,
      levelId: row.level_id,
      player: { id: row.player_id, displayName: row.display_name },
      ticks: row.ticks,
      status: row.status,
    },
    log: row.log,
  };
}
