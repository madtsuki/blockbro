import type { Adventure, AdventureSummary, LevelRun, Player, PublicPlayer } from "@blockbro/contracts";
import type { AdventureRow, LevelRunRow, PlayerRow } from "@blockbro/db";
import type { PlayerProgress } from "./data/players.js";
import { playerLevelForXp } from "./domain/playerLevel.js";

/** Database rows as the contracts' response shapes. */

export function toPublicPlayer(row: PlayerRow, progress: PlayerProgress): PublicPlayer {
  return {
    id: row.id,
    displayName: row.displayName,
    createdAt: row.createdAt.toISOString(),
    xp: progress.xp,
    ...playerLevelForXp(progress.xp),
    stats: progress.stats,
  };
}

export function toPlayer(row: PlayerRow, progress: PlayerProgress): Player {
  return {
    ...toPublicPlayer(row, progress),
    hasRecoveryCode: row.recoveryCodeHash !== null,
    steamLinked: row.steamId !== null,
    madtsukiLinked: row.madtsukiUserId !== null,
  };
}

export function toLevelRun(row: LevelRunRow): LevelRun {
  return {
    id: row.id,
    adventureId: row.adventureId,
    position: row.position,
    level: row.levelId,
    exit: row.exit,
    nextLevel: row.nextLevel,
    ticks: row.ticks,
    xp: row.xp,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toAdventureSummary(row: AdventureRow): AdventureSummary {
  return {
    id: row.id,
    status: row.status,
    currentLevel: row.currentLevel,
    levelCount: row.levelCount,
    totalTicks: row.totalTicks,
    totalXp: row.totalXp,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}

export function toAdventure(row: AdventureRow, levelRuns: readonly LevelRunRow[]): Adventure {
  return { ...toAdventureSummary(row), levelRuns: levelRuns.map(toLevelRun) };
}
