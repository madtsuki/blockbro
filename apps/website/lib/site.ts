/** Facts about the project shown on more than one page. */

export const SOURCE_URL = "https://github.com/madtsuki/blockbro";
export const LICENSE_URL = `${SOURCE_URL}/blob/main/LICENSE`;

/** Where players send privacy requests, if set at build time. */
export function contactEmail(): string | undefined {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return email ? email : undefined;
}

/** Environment variables, as `process.env` holds them. */
type Env = Readonly<Record<string, string | undefined>>;

function withScheme(host: string | undefined): URL | undefined {
  const trimmed = host?.trim();
  if (!trimmed) {
    return undefined;
  }
  try {
    return new URL(/^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return undefined;
  }
}

/**
 * The site's own address, which share cards and links in other apps need in full. Set
 * `NEXT_PUBLIC_SITE_URL` for a custom domain; on Vercel the production domain, then the branch's
 * preview address, stand in (`VERCEL_*`, set by Vercel); locally, the dev server.
 */
export function siteUrl(env: Env = process.env): URL {
  const production = env.VERCEL_ENV === "production" ? env.VERCEL_PROJECT_PRODUCTION_URL : undefined;
  return (
    withScheme(env.NEXT_PUBLIC_SITE_URL) ??
    withScheme(production) ??
    withScheme(env.VERCEL_BRANCH_URL) ??
    withScheme(env.VERCEL_URL) ??
    new URL("http://localhost:3000")
  );
}
