// Replays a run log with the game's verifier build through the server's own code, as an upload
// would (docs/VERIFY.md). CI runs it on the build it exports; it also helps when a run's verdict
// is in question.
//
//   pnpm --filter @blockbro/server build
//   pnpm --filter @blockbro/server verify-run <binary> <run.ndjson> <level> <exit> <ticks>
//
// Prints the verdict as JSON. Exits 0 when the build gave a verdict (verified or rejected), 1 when
// the run was left unverified, 2 on wrong arguments.
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { godotVerifier, packFor } from "../dist/runs/godotVerifier.js";

const [binary, logPath, levelId, exit, ticks] = process.argv.slice(2);
if (ticks === undefined) {
  console.error("usage: verify-run <binary> <run.ndjson> <level> <exit> <ticks>");
  process.exit(2);
}

const verifier = godotVerifier({ binary, pack: packFor(binary), timeoutMs: 120_000 });
const started = performance.now();
const verdict = await verifier.verify({
  levelId,
  exit: Number(exit),
  claimedTicks: Number(ticks),
  log: readFileSync(logPath, "utf8"),
});
console.log(JSON.stringify({ ...verdict, ms: Math.round(performance.now() - started) }));
process.exit(verdict.status === "unverified" ? 1 : 0);
