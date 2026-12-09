import {
  checkRunLog,
  exitDestination,
  getLevel,
  type AdventureLevel,
  type RunLogEnd,
  type RunLogHeader,
  type uploadLevelRunRequestSchema,
} from "@blockbro/contracts";
import type { z } from "zod";
import { validateLevelTicks } from "../domain/levelTime.js";
import { badRequest, payloadTooLarge } from "../http/errors.js";

export type LevelRunUpload = z.infer<typeof uploadLevelRunRequestSchema>;

export interface CheckedUpload {
  readonly level: AdventureLevel;
  /** Where the door leads: a level id or "end". */
  readonly destination: string;
  readonly header: RunLogHeader;
  readonly end: RunLogEnd;
  readonly logBytes: number;
}

/**
 * The checks an upload passes before anything is stored: the log's size, the door, the log's
 * structure (a header first and an end last, records in tick order), that it is a cleared run of
 * the level claimed, and that the claimed time fits in it and is possible. Whether the inputs
 * really clear the level is the verifier's question (phase 7).
 */
export function checkUpload(upload: LevelRunUpload, maxLogBytes: number): CheckedUpload {
  const logBytes = Buffer.byteLength(upload.log, "utf8");
  if (logBytes > maxLogBytes) {
    throw payloadTooLarge(`The run log is ${logBytes} bytes; the limit is ${maxLogBytes}.`);
  }

  const level = getLevel(upload.level);
  if (level === undefined || !level.in_adventure) {
    throw badRequest(`There is no adventure level "${upload.level}".`);
  }
  const destination = exitDestination(level, upload.exit);
  if (destination === undefined) {
    throw badRequest(`Level "${upload.level}" has no door ${upload.exit}.`);
  }
  if (destination === null) {
    throw badRequest(`Door ${upload.exit} of level "${upload.level}" leads nowhere.`);
  }

  const check = checkRunLog(upload.log);
  // `=== false`, not `!check.ok`: Vercel's build type-checks without strictNullChecks, where only an
  // equality test narrows the union.
  if (check.ok === false) {
    throw badRequest(`The run log is not valid: ${check.errors.join("; ")}.`);
  }
  const { header, end } = check;
  if (header.level !== upload.level) {
    throw badRequest(`The run log is for level "${header.level}", not "${upload.level}".`);
  }
  if (end.result !== "cleared") {
    throw badRequest(`The run log ends "${end.result}", not "cleared".`);
  }
  if (upload.ticks > end.tick) {
    throw badRequest(`The claimed time (${upload.ticks} ticks) is longer than the run log (${end.tick} ticks).`);
  }
  validateLevelTicks(upload.ticks, level.target_ticks);

  return { level, destination, header, end, logBytes };
}
