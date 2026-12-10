/** Text sizing for share cards (components/ShareCard.tsx), where nothing can wrap past the space it has. */

/** The largest title size, for names up to this many characters. */
const FULL_SIZE = 104;
const FULL_SIZE_CHARACTERS = 10;

/**
 * The font size that keeps a player's name (3 to 20 characters, packages/contracts) on at most two
 * lines of the card's 600-pixel text column.
 */
export function playerCardTitleSize(name: string): number {
  const length = Math.max(name.length, 1);
  if (length <= FULL_SIZE_CHARACTERS) {
    return FULL_SIZE;
  }
  return Math.max(64, Math.floor((FULL_SIZE * FULL_SIZE_CHARACTERS) / length));
}
