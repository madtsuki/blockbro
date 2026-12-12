import { PALETTE } from "@blockbro/brand";
import { ImageResponse } from "next/og";
import { BlockIcon } from "@/components/ShareCard";
import { readBlockArt } from "@/lib/read-art";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The home-screen icon: the game's crate on the page's cream, since iOS shows no transparency. */
export default async function AppleIcon() {
  const block = await readBlockArt();
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: PALETTE.cream }}>
      <BlockIcon block={block} size={148} />
    </div>,
    size,
  );
}
