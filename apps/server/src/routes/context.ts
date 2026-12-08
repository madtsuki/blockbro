import type { Database } from "@blockbro/db";
import type { RateLimiter } from "../http/rateLimit.js";
import type { RunVerifier } from "../runs/verifier.js";

/** What the /v1 routes share. */
export interface RouteContext {
  readonly db: Database;
  readonly limiter: RateLimiter;
  /** The largest run log an upload may carry, in UTF-8 bytes. */
  readonly runLogMaxBytes: number;
  readonly verifier: RunVerifier;
}
