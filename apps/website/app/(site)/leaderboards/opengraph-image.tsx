import { ImageResponse } from "next/og";
import { SHARE_CARD_SIZE, ShareCard } from "@/components/ShareCard";
import { shareFonts } from "@/lib/share-fonts";

export const alt = "BlockBro leaderboards: BlockBro standing on the top step of a podium of crates.";
export const size = SHARE_CARD_SIZE;
export const contentType = "image/png";

/** The leaderboards' share card. */
export default async function Image() {
  return new ImageResponse(
    <ShareCard
      title="Leaderboards"
      text="The fastest runs through every level, and the whole adventure."
      action="Beat the best times"
      scene="podium"
    />,
    { ...size, fonts: await shareFonts() },
  );
}
