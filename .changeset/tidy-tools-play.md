---
"@blockbro/mcp": minor
---

An MCP server for agents: `pnpm -s mcp` serves the game's agent CLI over stdio with one tool per verb (`level_new`, `step`, `act`, `observe`, `replay_load`, `replay_seek`, `replay_diff`). `observe` shows the ASCII map by default. Pass the same `log` on every call to keep one run going. A failed call comes back as a tool error with the CLI's output and stderr, and a call that runs past 60 seconds is stopped (`BLOCKBRO_MCP_TIMEOUT_MS`). AGENTS.md §5 shows how to add it to an MCP client.
