/** Facts about the project shown on more than one page. */

export const SOURCE_URL = "https://github.com/madtsuki/blockbro";
export const LICENSE_URL = `${SOURCE_URL}/blob/main/LICENSE`;

/** Where players send privacy requests, if set at build time. */
export function contactEmail(): string | undefined {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return email ? email : undefined;
}
