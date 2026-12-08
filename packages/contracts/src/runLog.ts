import { z } from "zod";

/**
 * Structural checks for a run log (AGENTS.md §4; the game writes it in
 * `apps/blockbro/src/runlog/run_log.gd`). NDJSON, one record per line: a `header`, then `input`,
 * `ev`, `hash` and `marker` records in tick order, then an `end`. These checks say the text is a
 * well-formed log; only replaying it (docs/MIGRATION.md phase 7) says the run happened.
 */

export const RUN_LOG_FORMAT = 1;

/** `RunLog.RESULT_*` in run_log.gd. */
export const RUN_LOG_RESULTS = ["open", "cleared", "quit"] as const;
export type RunLogResult = (typeof RUN_LOG_RESULTS)[number];

/** The records between the header and the end (`RunLog.RECORD_TYPES`). */
export const RUN_LOG_RECORD_TYPES = ["input", "ev", "hash", "marker"] as const;

/** `sha256_text().left(16)`: state, level and tuning hashes. */
const shortHashSchema = z.string().regex(/^[0-9a-f]{16}$/, "Expected 16 lowercase hex digits");
const tickSchema = z.number().int().min(0);

export const runLogHeaderSchema = z.looseObject({
  type: z.literal("header"),
  format: z.literal(RUN_LOG_FORMAT),
  game_version: z.string(),
  commit: z.string(),
  sim_version: z.number().int().min(1),
  tuning_hash: shortHashSchema,
  level: z.string().min(1),
  level_hash: shortHashSchema,
  // A 64-bit Godot int can be past 2^53 once read as a JS number; only its integerness is checked.
  seed: z.number().refine(Number.isInteger, "Expected an integer"),
  platform: z.string(),
});

export const runLogEndSchema = z.strictObject({
  type: z.literal("end"),
  tick: tickSchema,
  result: z.enum(RUN_LOG_RESULTS),
  hash: shortHashSchema,
});

const runLogRecordSchema = z.looseObject({
  type: z.enum(RUN_LOG_RECORD_TYPES),
  tick: tickSchema,
});

export type RunLogHeader = z.infer<typeof runLogHeaderSchema>;
export type RunLogEnd = z.infer<typeof runLogEndSchema>;

export interface CheckedRunLog {
  readonly ok: true;
  readonly header: RunLogHeader;
  readonly end: RunLogEnd;
  /** Records between the header and the end. */
  readonly recordCount: number;
}

export interface BrokenRunLog {
  readonly ok: false;
  /** What is wrong, with line numbers; at most MAX_ERRORS entries. */
  readonly errors: readonly string[];
}

export type RunLogCheck = CheckedRunLog | BrokenRunLog;

const MAX_ERRORS = 10;

/** Checks that `text` is a whole run log: header first, end last, records in tick order between. */
export function checkRunLog(text: string): RunLogCheck {
  const errors: string[] = [];
  const lines = text
    .split("\n")
    .map((line, index) => ({ number: index + 1, text: line.trim() }))
    .filter((line) => line.text.length > 0);

  const first = lines[0];
  const last = lines.at(-1);
  if (first === undefined || last === undefined || lines.length < 2) {
    return { ok: false, errors: ["A run log needs at least a header and an end line"] };
  }

  const header = parseLine(first, runLogHeaderSchema, "a format 1 header", errors);
  const end = parseLine(last, runLogEndSchema, "an end record", errors);

  let lastTick = 0;
  for (const line of lines.slice(1, -1)) {
    if (errors.length >= MAX_ERRORS) {
      break;
    }
    const record = parseLine(line, runLogRecordSchema, "an input, ev, hash or marker record", errors);
    if (record === undefined) {
      continue;
    }
    if (record.tick < lastTick) {
      errors.push(`line ${line.number}: tick ${record.tick} is before tick ${lastTick}`);
    }
    if (end !== undefined && record.tick > end.tick) {
      errors.push(`line ${line.number}: tick ${record.tick} is after the end at tick ${end.tick}`);
    }
    lastTick = Math.max(lastTick, record.tick);
  }

  if (header === undefined || end === undefined || errors.length > 0) {
    return { ok: false, errors: errors.slice(0, MAX_ERRORS) };
  }
  return { ok: true, header, end, recordCount: lines.length - 2 };
}

function parseLine<TRecord>(
  line: { readonly number: number; readonly text: string },
  schema: z.ZodType<TRecord>,
  expected: string,
  errors: string[],
): TRecord | undefined {
  let value: unknown;
  try {
    value = JSON.parse(line.text);
  } catch {
    errors.push(`line ${line.number}: not JSON`);
    return undefined;
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue === undefined || issue.path.length === 0 ? "" : ` (${issue.path.join(".")}: ${issue.message})`;
    errors.push(`line ${line.number}: expected ${expected}${where}`);
    return undefined;
  }
  return parsed.data;
}
