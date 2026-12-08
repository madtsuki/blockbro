import type { Level, LevelRunStatus, RunLogEnd, RunLogHeader } from "@blockbro/contracts";

/** An uploaded level run that passed the structural checks, for a verifier to judge. */
export interface RunToVerify {
  readonly playerId: string;
  readonly levelId: string;
  readonly level: Level;
  /** The door taken, 1-based. */
  readonly exit: number;
  readonly claimedTicks: number;
  /** The run log, NDJSON. */
  readonly log: string;
  readonly header: RunLogHeader;
  readonly end: RunLogEnd;
}

export type Verdict =
  | { readonly status: Extract<LevelRunStatus, "verified"> }
  /** `reason`: why the verifier could not judge the run, for the logs; the player never sees it. */
  | { readonly status: Extract<LevelRunStatus, "unverified">; readonly reason?: string }
  | { readonly status: Extract<LevelRunStatus, "rejected">; readonly reason: string };

/**
 * A verifier replays the log in the sim and says whether it clears the level through that door in
 * the claimed time (docs/VERIFY.md; `godotVerifier`). Without one every run is stored `unverified`.
 * A rejected run is kept with its reason, does not advance the adventure run, and the upload
 * answers 422.
 */
export interface RunVerifier {
  verify(run: RunToVerify): Promise<Verdict>;
}

export const UNVERIFIED_RUNS: RunVerifier = {
  verify: () => Promise.resolve({ status: "unverified" }),
};
