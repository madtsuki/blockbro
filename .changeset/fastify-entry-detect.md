---
"@blockbro/server": patch
---

The server builds on Vercel: `src/server.ts` imports `fastify` itself, which Vercel looks for in the entry point, and the Steam sign-in calls `fetch` from `undici`, whose types Vercel's type check reads as they are (it saw the global `Response` as an empty type).
