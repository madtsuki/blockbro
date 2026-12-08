---
name: repro-from-log
description: Reproduce a BlockBro bug report from its run log, find the cause, fix it and keep the log as a regression replay. Use when an issue or playtest note comes with a run log, or when asked to reproduce or fix a reported bug.
---

# Reproduce a report from its run log

A run log replays to the tick (AGENTS.md §4), so a report with a log is a failing test waiting to be
written. Commands below use the agent CLI (`pnpm -s game:cli`, AGENTS.md §5).

## Steps

1. **Get the log and the build.** From the issue: the attached log and the build (version and git
   hash). If the log's sim version differs from the current one, check out the build's commit in a
   separate worktree first; old logs replay only at their version.
2. **Replay to the marker.**
   ```text
   pnpm -s game:cli replay load <log>
   pnpm -s game:cli replay seek <marker tick - 120>
   pnpm -s game:cli observe --format ascii
   pnpm -s game:cli step --ticks 120
   pnpm -s game:cli observe --format json
   ```
   Read the events between the two observations. Confirm you see what the player described before
   changing anything. If the replay's hashes do not match the log's `hash` lines, stop: that is a
   determinism bug, and it comes first.
3. **Name the cause** in one sentence, with the file and function.
4. **Fix it** following `.agents/rules/sim.md` if the fix is in `src/sim/`.
5. **Keep the log.** Copy it to `apps/blockbro/tests/replays/regressions/<issue>-<level>.ndjson`
   with an expected outcome, and run the replays. A sim fix changes results on purpose: re-record
   only the affected solution replays and write why in the commit.
6. **Report** on the issue: the cause, the fix, and the replay that now covers it.

## Rules

- No guessing from the description alone when a log exists; replay it.
- A log carries no personal data; never add the reporter's name to files or commits.
