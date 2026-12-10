import { madtsukiDeviceRequests, type Database, type MadtsukiDeviceRequestRow } from "@blockbro/db";
import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { DEVICE_POLL_INTERVAL_SECONDS } from "../auth/madtsuki.js";

/**
 * madtsuki.com device sign-ins in progress. The device code stays here; the game holds only the
 * request id, which the server stores as a SHA-256. A request started with a bearer token belongs
 * to that player (it links rather than signs in), and only that player's polls find it; one
 * started without a token is found only by polls without one.
 */

export type NewDeviceRequest = Pick<MadtsukiDeviceRequestRow, "requestHash" | "deviceCode" | "playerId" | "intervalSeconds" | "expiresAt">;

export async function saveDeviceRequest(db: Database, request: NewDeviceRequest): Promise<void> {
  await db.insert(madtsukiDeviceRequests).values(request);
}

/** Forgets requests whose code has run out: the game stopped polling them. */
export async function deleteExpiredDeviceRequests(db: Database, now: Date): Promise<void> {
  await db.delete(madtsukiDeviceRequests).where(lte(madtsukiDeviceRequests.expiresAt, now));
}

export async function deleteDeviceRequest(db: Database, requestHash: string): Promise<void> {
  await db.delete(madtsukiDeviceRequests).where(eq(madtsukiDeviceRequests.requestHash, requestHash));
}

/** What a poll may do next. */
export type PollClaim =
  | { readonly kind: "missing" }
  | { readonly kind: "expired" }
  /** Polled before the interval passed; the interval is now 5 s longer (RFC 8628 §3.5). */
  | { readonly kind: "too_soon"; readonly interval: number }
  | { readonly kind: "ready"; readonly request: MadtsukiDeviceRequestRow };

/**
 * Claims the next poll of a request for `playerId` (undefined for a sign-in). At most one poll per
 * interval gets through to madtsuki.com, however many the game sends.
 */
export async function claimPoll(db: Database, requestHash: string, playerId: string | undefined, now: Date): Promise<PollClaim> {
  const mine = and(
    eq(madtsukiDeviceRequests.requestHash, requestHash),
    playerId === undefined ? isNull(madtsukiDeviceRequests.playerId) : eq(madtsukiDeviceRequests.playerId, playerId),
  );
  const rows = await db.select().from(madtsukiDeviceRequests).where(mine).limit(1);
  const row = rows[0];
  if (row === undefined) {
    return { kind: "missing" };
  }
  if (row.expiresAt <= now) {
    await deleteDeviceRequest(db, requestHash);
    return { kind: "expired" };
  }
  const claimed = await db
    .update(madtsukiDeviceRequests)
    .set({ polledAt: now })
    .where(
      and(
        mine,
        or(
          isNull(madtsukiDeviceRequests.polledAt),
          lte(madtsukiDeviceRequests.polledAt, sql`${now.toISOString()}::timestamptz - make_interval(secs => ${madtsukiDeviceRequests.intervalSeconds})`),
        ),
      ),
    )
    .returning();
  const request = claimed[0];
  if (request === undefined) {
    return { kind: "too_soon", interval: await slowDown(db, requestHash) };
  }
  return { kind: "ready", request };
}

/** Lengthens the wait between polls by 5 s, as `slow_down` asks; the new interval. */
export async function slowDown(db: Database, requestHash: string): Promise<number> {
  const rows = await db
    .update(madtsukiDeviceRequests)
    .set({ intervalSeconds: sql`${madtsukiDeviceRequests.intervalSeconds} + ${DEVICE_POLL_INTERVAL_SECONDS}` })
    .where(eq(madtsukiDeviceRequests.requestHash, requestHash))
    .returning({ interval: madtsukiDeviceRequests.intervalSeconds });
  return rows[0]?.interval ?? DEVICE_POLL_INTERVAL_SECONDS;
}
