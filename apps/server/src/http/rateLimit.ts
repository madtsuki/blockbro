import type { ENDPOINTS, EndpointName } from "@blockbro/contracts";
import { rateLimits, type Database } from "@blockbro/db";
import { sql } from "drizzle-orm";
import { rateLimited } from "./errors.js";

export interface RateLimitRule {
  /** Burst size. */
  readonly capacity: number;
  /** Tokens added back per second. */
  readonly refillPerSecond: number;
}

export interface EndpointRateLimit {
  /** Per signed-in player. Endpoints without a player (sign-up, recovery) have only `perIp`. */
  readonly perPlayer?: RateLimitRule;
  /** Per client address (IPv6 by /64), larger than `perPlayer` because players share addresses. */
  readonly perIp: RateLimitRule;
}

/** The endpoints `ENDPOINTS` marks `rateLimited`; each must have a rule below. */
export type RateLimitedEndpoint = {
  [Name in EndpointName]: (typeof ENDPOINTS)[Name]["rateLimited"] extends true ? Name : never;
}[EndpointName];

export type RateLimitTable = Readonly<Record<RateLimitedEndpoint, EndpointRateLimit>>;

function perMinute(count: number): RateLimitRule {
  return { capacity: count, refillPerSecond: count / 60 };
}

function perHour(count: number): RateLimitRule {
  return { capacity: count, refillPerSecond: count / 3600 };
}

export const RATE_LIMITS: RateLimitTable = {
  createPlayer: { perIp: perHour(20) },
  recoverPlayer: { perIp: perHour(20) },
  steamLogin: { perIp: perMinute(20) },
  // Each start asks madtsuki.com for a code; a player needs one per sign-in.
  startMadtsukiDevice: { perPlayer: perHour(20), perIp: perMinute(10) },
  // The game polls every 5 s or more while the player approves; room for a few at one address.
  pollMadtsukiDevice: { perPlayer: perMinute(30), perIp: perMinute(90) },
  updateMe: { perPlayer: perHour(20), perIp: perHour(60) },
  newRecoveryCode: { perPlayer: perHour(10), perIp: perHour(30) },
  deleteMe: { perPlayer: perHour(5), perIp: perHour(30) },
  startAdventure: { perPlayer: perMinute(10), perIp: perMinute(30) },
  abandonAdventure: { perPlayer: perMinute(20), perIp: perMinute(60) },
  // A short level clears in a few seconds; bursts cover a queue of uploads sent after a reconnect.
  uploadLevelRun: { perPlayer: perMinute(60), perIp: perMinute(180) },
};

/**
 * Token buckets in Postgres (Kensai's pattern): one atomic upsert refills a bucket by the time
 * since its last use and takes a token, so limits hold across every function instance.
 */
export class RateLimiter {
  private readonly db: Database;
  private readonly rules: RateLimitTable;

  constructor(db: Database, rules: RateLimitTable) {
    this.db = db;
    this.rules = rules;
  }

  /** Takes a token for the player (when signed in) and the address; 429 when either is empty. */
  async take(endpoint: RateLimitedEndpoint, ip: string, playerId?: string): Promise<void> {
    const rule = this.rules[endpoint];
    if (rule.perPlayer !== undefined && playerId !== undefined) {
      await this.takeFrom(`${endpoint}:player:${playerId}`, rule.perPlayer);
    }
    await this.takeFrom(`${endpoint}:ip:${addressBucket(ip)}`, rule.perIp);
  }

  private async takeFrom(key: string, rule: RateLimitRule): Promise<void> {
    const rows = await this.db
      .insert(rateLimits)
      .values({ key, tokens: rule.capacity - 1, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          tokens: sql`greatest(-1, least(${rule.capacity}, ${rateLimits.tokens} + extract(epoch from (now() - ${rateLimits.updatedAt})) * ${rule.refillPerSecond}) - 1)`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ tokens: rateLimits.tokens });
    const tokens = rows[0]?.tokens ?? -1;
    if (tokens < 0) {
      // The next request succeeds once the bucket has refilled to one token after this one.
      throw rateLimited((1 - tokens) / rule.refillPerSecond);
    }
  }
}

/**
 * The bucket for a client address: IPv4 as is, IPv6 by its /64, since one subscriber is usually
 * handed a whole /64 and could otherwise rotate through it.
 */
export function addressBucket(ip: string): string {
  if (!ip.includes(":")) {
    return ip;
  }
  const mappedV4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mappedV4?.[1] !== undefined) {
    return mappedV4[1];
  }
  const [head = "", tail] = ip.toLowerCase().split("::", 2);
  const headGroups = head === "" ? [] : head.split(":");
  const tailGroups = tail === undefined || tail === "" ? [] : tail.split(":");
  const missing = Math.max(0, 8 - headGroups.length - tailGroups.length);
  const groups = tail === undefined ? headGroups : [...headGroups, ...Array<string>(missing).fill("0"), ...tailGroups];
  return `${groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}
