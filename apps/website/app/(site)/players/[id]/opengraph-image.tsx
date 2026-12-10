import { ImageResponse } from "next/og";
import { SHARE_CARD_SIZE, ShareCard } from "@/components/ShareCard";
import { getPlayer } from "@/lib/api";
import { formatTicks, isPlayerId } from "@/lib/boards";
import { shareFonts } from "@/lib/share-fonts";
import { playerCardTitleSize } from "@/lib/share-text";

export const alt = "A BlockBro player's level and stats, BlockBro standing on a stack of crates beside them.";
export const size = SHARE_CARD_SIZE;
export const contentType = "image/png";

type Params = Promise<{ id: string }>;

/** A player's share card: their name, level and best numbers. Any player it can't read gets the general one. */
export default async function Image({ params }: { readonly params: Params }) {
  const { id } = await params;
  const answer = isPlayerId(id) ? await getPlayer(id) : undefined;
  const fonts = await shareFonts();
  if (!answer?.ok) {
    return new ImageResponse(
      <ShareCard title="A BlockBro player" titleSize={80} text="Their level, stats and best times." action="Play free in your browser" scene="climb" />,
      { ...size, fonts },
    );
  }
  const player = answer.data;
  const best = player.stats.bestAdventureTicks;
  return new ImageResponse(
    <ShareCard
      title={player.displayName}
      titleSize={playerCardTitleSize(player.displayName)}
      text={`Player level ${String(player.level)}`}
      action="Play free in your browser"
      scene="climb"
      stats={[
        { label: "XP", value: player.xp.toLocaleString("en") },
        { label: "Levels cleared", value: player.stats.levelsCleared.toLocaleString("en") },
        best === null
          ? { label: "Adventures", value: player.stats.adventuresCompleted.toLocaleString("en") }
          : { label: "Best adventure", value: formatTicks(best) },
      ]}
    />,
    { ...size, fonts },
  );
}
