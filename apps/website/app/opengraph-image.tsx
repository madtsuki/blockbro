import { ImageResponse } from "next/og";
import { SHARE_CARD_SIZE, ShareCard } from "@/components/ShareCard";
import { readShareArt } from "@/lib/read-art";
import { shareFonts } from "@/lib/share-fonts";

export const alt =
  "BlockBro, a hero in a red cap, standing between crates in a meadow, a door on either side. Carry it. Throw it. Stack it. Climb it. Play free in your browser.";
export const size = SHARE_CARD_SIZE;
export const contentType = "image/png";

/** The site's share card, used by every page that has none of its own. */
export default async function Image() {
  return new ImageResponse(
    <ShareCard text="Carry it. Throw it. Stack it. Climb it." action="Play free in your browser" art={await readShareArt()} />,
    { ...size, fonts: await shareFonts() },
  );
}
