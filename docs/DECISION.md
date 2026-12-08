# Gate 1: greenlight memo

**Decision (2026-12-07): greenlit. Phase 2 starts on our own sim (D1 stands).** The determinism
spike passed: a web build replayed a native run of 10,000 ticks and reached every hash the native
build recorded.

## The question

Phase 1 asked the riskiest question first (MIGRATION.md): does a GDScript sim give identical hashes
in a native build and in the browser? Verified leaderboard times, replays and ghosts (GDD) all
depend on it. If it had failed, D1 would have been revisited before any mechanic was built on it.

## What ran

The `web-spike` job in `.github/workflows/ci.yml`, on every pull request:

1. **Native.** Godot 4.7.2, Linux x86_64, headless on a GitHub runner. The agent CLI records a run
   on the sandbox level: `level new --level sandbox --seed 1`, then `step --ticks 10000 --random 42`
   (a new seeded-random input every 8 ticks: nothing, left, right, jump, or left or right with
   jump). The run log stores a state hash every 60 ticks and the final hash.
2. **Web.** The same commit's web export (Godot 4.7.2 web template, Emscripten 4.0.20,
   single-threaded wasm, Compatibility renderer) in headless Chromium (Playwright 1.65.2,
   SwiftShader WebGL 2). The page hands the log to the game, and `DeterminismCheck`
   (`src/runlog/determinism_check.gd`) replays it and compares every hash
   (`e2e/determinism.spec.ts`).

## Result

[CI run 47980673833](https://github.com/madtsuki/blockbro/actions/runs/47980673833):

| | |
| --- | --- |
| Ticks replayed | 10,000 (2 min 47 s of play at 60 Hz) |
| Hashes compared | 167, all equal |
| Final hash | `39c83ce8de2ee3b5` on both |
| Mismatches, warnings | None |
| Web replay time | 261 ms for 10,000 ticks: about 26 µs a tick, under 0.2% of a 60 Hz frame |

The sim leaves the frame budget to rendering. The timing is from a CI runner, not a phone; phone
frame rates are a phase 6 check.

## What it does not cover yet

- **One browser engine (Chromium).** The wasm file is the same in every browser and WebAssembly's
  integer maths is fully specified, so the risk is low, but iPhones run WebKit. Phase 6.2 ran the
  spike in WebKit on CI (2026-12-08): the same 167 hashes over 10,000 ticks, final hash
  `592b5dc5d802256b`, in 1.1 s. WebKit is now required like Chromium. Headless Firefox on CI could
  not create a WebGL 2 context, so Godot did not start; it now runs headed under Xvfb and is
  reported in the `web-spike` job's summary until it passes.
- **One native platform (Linux x86_64).** Phase 8 runs the replay tests on the Windows and macOS
  builds it ships.
- **Only the player exists.** Walking, jumping, falling and respawning are in the sim; blocks, keys,
  doors, buttons, portals and the power-up come in phase 2. Two guards keep them deterministic:
  `check:sim` bans floats and engine APIs in `src/sim/`, and the spike runs on every pull request.
  Each phase 2 mechanic should get a place in the sandbox level so the spike's random run reaches
  it. If the spike ever fails, `pnpm -s game:cli replay diff` finds the first tick and field that
  differ.

## Found on the way

- On the web, `JavaScriptBridge.eval` hands a JS `true` back as the int `1`, so `== true` never
  matches. The page now answers with a string. Noted in
  [standards/GODOT.md](standards/GODOT.md#web-export).

## Gate 1 checklist

| Item | State |
| --- | --- |
| Game profile | Decided (GDD §0), except the business model (D8) |
| Determinism spike | Passed (above) |
| D1 gameplay physics | Decided: our own sim |
| D7 test and format tools | In use as recommended (GUT, GDQuest formatter); not yet ticked |
| D3 art licence | Open. Blocks phase 2.5, the first committed art |
| D2, D5 level art and level list | Open. Block phase 3 |
| D6 web login | Open. Blocks phase 4 |
| D4 music and sound sources | Open. Blocks phase 5 |
| D9 domain | Open. Blocks phase 6 |
| D8 business model, stores, pitch | Open. Blocks phase 10; the plan suggests discussing it at Gate 1 |
