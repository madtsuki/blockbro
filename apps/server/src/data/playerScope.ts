import type { AdventureStatus } from "@blockbro/contracts";
import {
  adventures,
  levelRuns,
  players,
  type AdventureRow,
  type Database,
  type LevelRunRow,
  type PlayerRow,
} from "@blockbro/db";
import { and, asc, desc, eq } from "drizzle-orm";
import { countRows } from "./integers.js";

/** A level run to record; the scope supplies the player. */
export type NewLevelRun = Omit<typeof levelRuns.$inferInsert, "id" | "playerId" | "createdAt" | "verifiedAt">;

/** An adventure run's state after a level run. */
export type AdventureProgress = Pick<
  AdventureRow,
  "status" | "currentLevel" | "levelCount" | "totalTicks" | "totalXp" | "completedAt"
>;

/**
 * The signed-in player's data, and the only way routes reach it. Every query filters by the
 * player's id on every table it touches, parent rows included, so another player's id finds
 * nothing, which routes answer with 404 (.agents/rules/server.md). The Unity-era API looked up
 * sessions by id alone, so any player could add scenes to anyone's session. The database backs
 * this up: a level run's adventure must belong to the same player.
 */
export class PlayerScope {
  readonly playerId: string;
  private readonly db: Database;

  constructor(db: Database, playerId: string) {
    this.db = db;
    this.playerId = playerId;
  }

  /** Runs `work` in a transaction, with this player's scope over the transaction. */
  async transaction<Result>(work: (scope: PlayerScope) => Promise<Result>): Promise<Result> {
    return this.db.transaction((tx) => work(new PlayerScope(tx, this.playerId)));
  }

  async player(): Promise<PlayerRow | undefined> {
    const rows = await this.db.select().from(players).where(eq(players.id, this.playerId)).limit(1);
    return rows[0];
  }

  async countActiveAdventures(): Promise<number> {
    const rows = await this.db
      .select({ count: countRows() })
      .from(adventures)
      .where(and(eq(adventures.playerId, this.playerId), eq(adventures.status, "active")));
    return rows[0]?.count ?? 0;
  }

  async startAdventure(startLevel: string): Promise<AdventureRow> {
    const rows = await this.db.insert(adventures).values({ playerId: this.playerId, currentLevel: startLevel }).returning();
    const adventure = rows[0];
    if (adventure === undefined) {
      throw new Error("insert into adventures returned no row");
    }
    return adventure;
  }

  /** Newest first. */
  async adventures(status: AdventureStatus | undefined, limit: number): Promise<AdventureRow[]> {
    const mine = eq(adventures.playerId, this.playerId);
    return this.db
      .select()
      .from(adventures)
      .where(status === undefined ? mine : and(mine, eq(adventures.status, status)))
      .orderBy(desc(adventures.startedAt), desc(adventures.id))
      .limit(limit);
  }

  async adventure(adventureId: string): Promise<AdventureRow | undefined> {
    const rows = await this.db.select().from(adventures).where(this.ownAdventure(adventureId)).limit(1);
    return rows[0];
  }

  /** Inside `transaction`: the adventure, locked until the transaction ends so uploads queue. */
  async lockAdventure(adventureId: string): Promise<AdventureRow | undefined> {
    const rows = await this.db.select().from(adventures).where(this.ownAdventure(adventureId)).limit(1).for("update");
    return rows[0];
  }

  /** In the order they were played. */
  async levelRuns(adventureId: string): Promise<LevelRunRow[]> {
    return this.db
      .select()
      .from(levelRuns)
      .where(and(eq(levelRuns.playerId, this.playerId), eq(levelRuns.adventureId, adventureId)))
      .orderBy(asc(levelRuns.position));
  }

  async insertLevelRun(levelRun: NewLevelRun): Promise<LevelRunRow> {
    const rows = await this.db
      .insert(levelRuns)
      .values({ ...levelRun, playerId: this.playerId })
      .returning();
    const inserted = rows[0];
    if (inserted === undefined) {
      throw new Error("insert into level_runs returned no row");
    }
    return inserted;
  }

  /** Undefined when the adventure is not this player's. */
  async updateAdventure(adventureId: string, progress: AdventureProgress): Promise<AdventureRow | undefined> {
    const rows = await this.db
      .update(adventures)
      .set({ ...progress, updatedAt: new Date() })
      .where(this.ownAdventure(adventureId))
      .returning();
    return rows[0];
  }

  /** False when there is no active adventure of this player's with that id. */
  async abandonAdventure(adventureId: string): Promise<boolean> {
    const rows = await this.db
      .update(adventures)
      .set({ status: "abandoned", currentLevel: null, updatedAt: new Date() })
      .where(and(this.ownAdventure(adventureId), eq(adventures.status, "active")))
      .returning({ id: adventures.id });
    return rows.length > 0;
  }

  private ownAdventure(adventureId: string) {
    return and(eq(adventures.id, adventureId), eq(adventures.playerId, this.playerId));
  }
}
