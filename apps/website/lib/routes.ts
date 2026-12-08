/**
 * Headers and rewrites for next.config.ts. Pure functions, so they are tested without a build.
 */

/** The Godot web export, copied into public/play/ by scripts/copy-game.mjs. */
export const GAME_ENTRY = "/play/index.html";

export interface HeaderRule {
  readonly source: string;
  readonly headers: { key: string; value: string }[];
}

export interface RewriteRule {
  readonly source: string;
  readonly destination: string;
}

/**
 * The export's file names are the same in every build, so browsers revalidate them on every
 * load (`no-cache`) and a player never runs an old build. Matches the files under /play/, not
 * the /play page itself.
 */
export function gameHeaders(): HeaderRule[] {
  return [{ source: "/play/:path+", headers: [{ key: "Cache-Control", value: "no-cache" }] }];
}

/**
 * Forwards `/api/<path>` to `<apiUrl>/<path>`, so the game calls its own origin and needs no
 * CORS. Without a URL there is no rewrite. A URL that is not plain http(s) fails the build
 * instead of shipping a broken rewrite.
 */
export function apiRewrites(apiUrl: string | undefined): RewriteRule[] {
  if (apiUrl === undefined || apiUrl.trim() === "") {
    return [];
  }
  let url: URL;
  try {
    url = new URL(apiUrl.trim());
  } catch {
    throw new Error(`BLOCKBRO_API_URL is not a URL: ${apiUrl}`);
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.search !== "" || url.hash !== "") {
    throw new Error(`BLOCKBRO_API_URL must be an http(s) URL without a query or fragment: ${apiUrl}`);
  }
  const base = `${url.origin}${url.pathname}`.replace(/\/+$/, "");
  return [{ source: "/api/:path*", destination: `${base}/:path*` }];
}
