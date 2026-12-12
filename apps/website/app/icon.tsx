import { ImageResponse } from "next/og";
import { BlockIcon } from "@/components/ShareCard";
import { readBlockArt } from "@/lib/read-art";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** The tab icon: the game's crate. */
export default async function Icon() {
  const block = await readBlockArt();
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex" }}>
      <BlockIcon block={block} size={size.width} />
    </div>,
    size,
  );
}
