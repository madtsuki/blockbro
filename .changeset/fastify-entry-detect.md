---
"@blockbro/server": patch
---

Vercel now finds the Fastify app: `src/server.ts` imports `fastify` itself, which Vercel's build looks for in the entry point rather than in the files it imports.
