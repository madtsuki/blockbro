---
"@blockbro/server": minor
---

Uploaded level runs are replayed in the game's verifier build before they count: a run whose inputs do not clear the level through that door in that time is rejected, and anything that keeps the server from judging it leaves it unverified, with the reason in the log. `RUN_VERIFIER`, `RUN_VERIFIER_PATH` and `RUN_VERIFIER_TIMEOUT_MS` configure it; production deploys from CI with the build.
