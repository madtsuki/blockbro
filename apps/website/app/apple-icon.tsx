import { PALETTE } from "@blockbro/brand";
import { ImageResponse } from "next/og";
import { BlockIcon } from "@/components/ShareCard";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The home-screen icon: app/icon.svg's block on the page's cream, since iOS shows no transparency. */
export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: PALETTE.cream }}>
      <BlockIcon size={140} />
    </div>,
    size,
  );
}
