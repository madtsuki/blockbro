import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import { apiRewrites, gameHeaders } from "./lib/routes";

/** Monorepo root. Set explicitly so Next never picks a lockfile further up (e.g. in a git worktree). */
const workspaceRoot = fileURLToPath(new URL("../..", import.meta.url));

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source; Next compiles them with the app.
  transpilePackages: ["@blockbro/brand"],
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
  poweredByHeader: false,
  // The web export is single-threaded, so /play needs no cross-origin isolation headers.
  // If threads are ever turned on, COOP/COEP go here for /play only (.agents/rules/website.md).
  headers: async () => gameHeaders(),
  // Only the game's pictures (public/art/, lib/art.ts) go through image optimisation.
  images: { localPatterns: [{ pathname: "/art/**", search: "" }] },
  rewrites: async () => apiRewrites(process.env.BLOCKBRO_API_URL),
};

export default nextConfig;
