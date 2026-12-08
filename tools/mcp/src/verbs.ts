// The agent CLI's verbs (apps/blockbro/tools/cli.gd) as MCP tools: one tool per verb, each with an
// input schema, a description for agents and the CLI arguments for a call. Keep in step with the
// CLI's USAGE text.

import { resolve } from "node:path";
import { z } from "zod";

/** A CLI verb as an MCP tool, with its input type erased so the list can hold every verb. */
export interface Verb {
  /** The MCP tool name. */
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly input: z.ZodObject;
  /** Never writes the session or any file. */
  readonly readOnly: boolean;
  /** Reads a call's input (throws a ZodError when it is invalid) and returns the CLI arguments. */
  readonly args: (input: unknown, repoRoot: string) => string[];
}

interface VerbSpec<Input extends z.ZodObject> extends Omit<Verb, "input" | "args"> {
  readonly input: Input;
  readonly args: (input: z.output<Input>, repoRoot: string) => string[];
}

function defineVerb<Input extends z.ZodObject>(spec: VerbSpec<Input>): Verb {
  return { ...spec, args: (input, repoRoot) => spec.args(spec.input.parse(input), repoRoot) };
}

/**
 * A path as Godot should read it. `res://` and `user://` paths stay as they are; any other path is
 * made absolute from the repo root, because Godot's working folder is the game's (apps/blockbro).
 */
export function godotPath(path: string, repoRoot: string): string {
  if (/^(res|user):\/\//.test(path)) {
    return path;
  }
  return resolve(repoRoot, path).replaceAll("\\", "/");
}

function option(name: string, value: string | number | undefined): string[] {
  return value === undefined ? [] : [`--${name}`, String(value)];
}

function logOption(log: string | undefined, repoRoot: string): string[] {
  return log === undefined ? [] : ["--log", godotPath(log, repoRoot)];
}

const BUTTON = "(?:LEFT|RIGHT|UP|DOWN|JUMP|ACT|REPORT)";
const MASK = `(?:NONE|\\d+|${BUTTON}(?:\\+${BUTTON})*)`;
const PART = `${MASK}(?:\\*[1-9]\\d*)?`;
const MASK_PATTERN = new RegExp(`^${MASK}$`);
const INPUTS_PATTERN = new RegExp(`^${PART}(?:,${PART})*$`);

const PATH_HELP = "Absolute, relative to the repo root, res:// (the game folder) or user:// (Godot's user data).";
const MASK_HELP =
  "A mask is NONE or buttons joined by +, from LEFT, RIGHT, UP, DOWN, JUMP, ACT (pick up, throw, " +
  "drop, or use a key on a door) and REPORT (marks a bug report). JUMP and ACT act on the tick they " +
  "are pressed, so let go for a tick before pressing again; holding JUMP longer jumps higher.";

const log = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Run log that holds the session. Default user://cli/session.ndjson, the one `pnpm -s game:cli` " +
      "uses. Pass the same path on every call to continue one run; another path keeps a separate " +
      `run. ${PATH_HELP}`,
  );
const ticks = z.number().int().min(1).optional();
const logPath = z.string().min(1);

const PLAY_RESULT =
  "Returns JSON: `log` (the session log's absolute path), `events` (what happened on these ticks, " +
  "like player_jumped, block_picked, door_opened, level_cleared) and `observation` (the state after " +
  "the last tick).";

export const VERBS: readonly Verb[] = [
  defineVerb({
    name: "level_new",
    title: "Start a level",
    description:
      "Start a new run of a level at tick 0 and save it as the session run log, replacing what that " +
      "log held. Call this first: step, act, observe and replay_seek continue the session. Returns " +
      "JSON: `log` (the session log's absolute path), `events` (empty) and `observation` (the state " +
      "at tick 0).",
    readOnly: false,
    input: z.object({
      level: z
        .string()
        .regex(/^\w[\w-]*$/, "a level id is a file name without .json, like playground")
        .describe(
          "Level id: a file name in apps/blockbro/levels/ without .json, like playground or sandbox. " +
            "An unknown id fails with the list of levels.",
        ),
      seed: z.number().int().optional().describe("Run seed, default 1. The same level, seed and inputs give the same run."),
      log,
    }),
    args: (input, repoRoot) => [
      "level",
      "new",
      ...option("level", input.level),
      ...option("seed", input.seed),
      ...logOption(input.log, repoRoot),
    ],
  }),
  defineVerb({
    name: "step",
    title: "Step the run",
    description:
      "Advance the session's run and save it. With no options it holds the current mask for `ticks` " +
      "ticks. With `inputs` it plays a whole sequence in one call, like RIGHT*30,RIGHT+JUMP*12,NONE*20. " +
      "With `random` it plays `ticks` ticks of seeded random input (a new mask every 8 ticks), to " +
      "explore or fuzz a level. The sim runs 60 ticks a second. " +
      PLAY_RESULT +
      " Call observe for a map.",
    readOnly: false,
    input: z
      .object({
        ticks: ticks.describe("Ticks to advance, default 1. Not used with inputs."),
        inputs: z
          .string()
          .regex(INPUTS_PATTERN, "an input spec is <mask>*<ticks> parts joined by commas, like RIGHT*30,RIGHT+JUMP*12")
          .optional()
          .describe(
            "Input spec: comma-separated <mask>*<ticks> parts, like RIGHT*30,RIGHT+JUMP*12,NONE*20 " +
              `(*<ticks> defaults to 1). The last mask stays held afterwards. ${MASK_HELP}`,
          ),
        random: z.number().int().optional().describe("Seed for `ticks` ticks of random input. The same seed gives the same inputs."),
        log,
      })
      .refine((input) => input.inputs === undefined || (input.ticks === undefined && input.random === undefined), {
        message: "inputs sets every tick itself: leave out ticks and random",
      }),
    args: (input, repoRoot) => [
      "step",
      ...option("ticks", input.ticks),
      ...option("inputs", input.inputs),
      ...option("random", input.random),
      ...logOption(input.log, repoRoot),
    ],
  }),
  defineVerb({
    name: "act",
    title: "Hold a mask",
    description:
      "Hold one input mask for `ticks` ticks (default 1) and save the run. The mask stays held for " +
      "later step calls without inputs. Use it for one move at a time, then observe. " +
      PLAY_RESULT,
    readOnly: false,
    input: z.object({
      mask: z
        .string()
        .regex(MASK_PATTERN, "a mask is NONE or upper-case buttons joined by +, like RIGHT+JUMP")
        .describe(`Buttons to hold, like RIGHT+JUMP. ${MASK_HELP}`),
      ticks: ticks.describe("Ticks to hold the mask, default 1."),
      log,
    }),
    args: (input, repoRoot) => [
      "act",
      ...option("mask", input.mask),
      ...option("ticks", input.ticks),
      ...logOption(input.log, repoRoot),
    ],
  }),
  defineVerb({
    name: "observe",
    title: "Observe the run",
    description:
      "The session's current state, without advancing it. `ascii` (the default, under about 3 KB): a " +
      "header line (tick, state hash, held mask), the player's position in pixels, speed and footing, " +
      "then up to 48x24 tiles around the player: # solid, . empty, @ player, B block, K key (b and k " +
      "while carried), D door, O portal, _ button, G gate, * power-up. `json`: every value, including " +
      "positions in sub-pixels, doors, buttons, gates, portals, power-ups, the result (running or " +
      "cleared) and the level clock.",
    readOnly: true,
    input: z.object({
      format: z.enum(["ascii", "json"]).default("ascii").describe("ascii (default) to look, json to read exact values."),
      log,
    }),
    args: (input, repoRoot) => ["observe", ...option("format", input.format), ...logOption(input.log, repoRoot)],
  }),
  defineVerb({
    name: "replay_load",
    title: "Load a run log",
    description:
      "Replay a run log file, check it against its recorded state hashes, and copy it into the " +
      "session log so step, act and observe continue from its end. Use it to reproduce a bug report " +
      "or to resume a saved run. Returns JSON: ok, length (ticks), result, mismatches, warnings, " +
      "markers (bug reports and bookmarks, with their ticks) and the observation at the end. When the " +
      "hashes do not match (a determinism bug) the tool returns an error carrying the same report.",
    readOnly: false,
    input: z.object({
      path: logPath.describe(`The run log (.ndjson) to load. ${PATH_HELP}`),
      log,
    }),
    args: (input, repoRoot) => ["replay", "load", godotPath(input.path, repoRoot), ...logOption(input.log, repoRoot)],
  }),
  defineVerb({
    name: "replay_seek",
    title: "Seek to a tick",
    description:
      "The state at a tick of the session's run, as JSON. Without `truncate` the session is " +
      "unchanged: the next step still starts from the end of the run. With `truncate` the run is cut " +
      "at that tick, so the next step or act plays from there, for example to try another move " +
      "before a bug report's marker.",
    readOnly: false,
    input: z.object({
      tick: z.number().int().min(0).describe("The tick to show; past the end means the end."),
      truncate: z.boolean().optional().describe("Cut the session's run at this tick. Default false."),
      log,
    }),
    args: (input, repoRoot) => [
      "replay",
      "seek",
      String(input.tick),
      ...(input.truncate === true ? ["--truncate"] : []),
      ...logOption(input.log, repoRoot),
    ],
  }),
  defineVerb({
    name: "replay_diff",
    title: "Compare two run logs",
    description:
      "Replay two run logs side by side and report the first tick where their states differ: the " +
      "tick, each run's mask on the tick before, the fields that differ and both states. Returns " +
      "{ same: true, length } when they match. Leaves the session alone. Use it to find where a " +
      "change to the sim moved a recorded run, or where two attempts split.",
    readOnly: true,
    input: z.object({
      a: logPath.describe(`The first run log. ${PATH_HELP}`),
      b: logPath.describe(`The second run log. ${PATH_HELP}`),
    }),
    args: (input, repoRoot) => ["replay", "diff", godotPath(input.a, repoRoot), godotPath(input.b, repoRoot)],
  }),
];
