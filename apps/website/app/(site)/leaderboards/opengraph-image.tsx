import { ImageResponse } from "next/og";
import { SHARE_CARD_SIZE, ShareCard } from "@/components/ShareCard";
import { readShareArt } from "@/lib/read-art";
import { shareFonts } from "@/lib/share-fonts";

export const alt = "BlockBro leaderboards: the fastest runs through every level, and the whole adventure.";
export const size = SHARE_CARD_SIZE;
export const contentType = "image/png";

/** The leaderboards' share card. */
export default async function Image() {
  return new ImageResponse(
    <ShareCard
      title="Leaderboards"
      titleSize={88}
      text="The fastest runs through every level, and the whole adventure."
      action="Beat the best times"
      scene="podium"
      art={await readShareArt()}
    />,
    { ...size, fonts: await shareFonts() },
  );
}
