/** The site's navigation. New sections add an entry here and nowhere else. */

export interface NavItem {
  readonly href: string;
  readonly label: string;
}

/**
 * Links in the header, before the Play button. Leaderboards (docs/MIGRATION.md 6.3) slot in
 * here as `{ href: "/leaderboards", label: "Leaderboards" }`.
 */
export const HEADER_ITEMS: readonly NavItem[] = [{ href: "/#how-to-play", label: "How to play" }];

/** The header's call to action. */
export const PLAY_ITEM: NavItem = { href: "/play", label: "Play" };

/** Links in the footer. */
export const FOOTER_ITEMS: readonly NavItem[] = [
  { href: "/credits", label: "Credits and licences" },
  { href: "/privacy", label: "Privacy" },
];

/** Whether a link points at the page being shown (or a page inside its section). */
export function isCurrentPage(pathname: string, href: string): boolean {
  if (href.includes("#")) {
    return false;
  }
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
