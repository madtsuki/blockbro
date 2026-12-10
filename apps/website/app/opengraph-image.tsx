import { ImageResponse } from "next/og";
import { SHARE_CARD_SIZE, ShareCard } from "@/components/ShareCard";
import { shareFonts } from "@/lib/share-fonts";

export const alt =
  "BlockBro: a pixel-art hero in a red cap standing on a stack of crates, a key and a door beside him. Carry it. Throw it. Stack it. Climb it.";
export const size = SHARE_CARD_SIZE;
export const contentType = "image/png";

/** The site's share card, used by every page that has none of its own. */
export default async function Image() {
  return new ImageResponse(
    <ShareCard text="Carry it. Throw it. Stack it. Climb it." action="Play free in your browser" scene="climb" />,
    { ...size, fonts: await shareFonts() },
  );
}
