---
"@blockbro/server": patch
---

The server builds on Vercel: `src/server.ts` imports `fastify` itself, which Vercel looks for in the entry point; the Steam sign-in calls `fetch` from `undici`, whose types Vercel's type check reads as they are (it saw the global `Response` as an empty type); and the run-upload check narrows a broken run log with `ok === false`, which also narrows in Vercel's check, run without strictNullChecks.
