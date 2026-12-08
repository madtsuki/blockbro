import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// The determinism spike (docs/MIGRATION.md 1.4, docs/DECISION.md): the web build replays a run log
// recorded by a native build and must reach every hash the native build recorded.
// SPIKE_LOG is the path of that log; CI records it with `pnpm -s game:cli step --random`.

type SpikeResult = {
  ok: boolean;
  error?: string;
  ticks: number;
  checked: number;
  final_hash: string;
  mismatches: unknown[];
  warnings: string[];
  platform: string;
  ms: number;
};

type SpikeWindow = { blockbroSpikeLog?: string; blockbroSpikeResult?: SpikeResult };

const logPath = process.env.SPIKE_LOG;

test("the web build replays a native run log to the same hashes", async ({ page }) => {
  test.skip(!logPath, "set SPIKE_LOG to a run log recorded by a native build");
  const text = readFileSync(logPath as string, "utf8");
  const lines = text.trim().split("\n");
  const end = JSON.parse(lines[lines.length - 1]) as { type: string; tick: number; hash: string };
  expect(end.type).toBe("end");

  page.on("console", (message) => {
    if (message.text().startsWith("determinism spike:")) console.log(message.text());
  });
  page.on("pageerror", (error) => console.log(`page error: ${error.message}`));
  await page.addInitScript((log) => {
    (window as unknown as SpikeWindow).blockbroSpikeLog = log;
  }, text);
  await page.goto("/?spike=1");

  const handle = await page.waitForFunction(
    () => (window as unknown as SpikeWindow).blockbroSpikeResult,
    undefined,
    { timeout: 150_000 },
  );
  const result = (await handle.jsonValue()) as SpikeResult;
  console.log(
    `web (${result.platform}): ${result.ticks} ticks, ${result.checked} hashes, ${result.ms} ms`,
  );

  expect(result.error).toBeUndefined();
  expect(result.warnings).toEqual([]);
  expect(result.mismatches).toEqual([]);
  expect(result.ticks).toBe(end.tick);
  expect(result.final_hash).toBe(end.hash);
  expect(result.ok).toBe(true);
});
