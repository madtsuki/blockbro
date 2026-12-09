---
"@blockbro/server": patch
---

The server builds on Vercel: `src/server.ts` imports `fastify` itself, which Vercel looks for in the entry point, and `tsconfig.json` names its `typeRoots`, so Vercel's compile (from a temporary tsconfig outside the repo that extends ours) finds `@types/node` and the fetch `Response` type.
