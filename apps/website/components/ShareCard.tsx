import { BORDERS, COLORS, FONT, PALETTE, RADII, SHADOWS } from "@blockbro/brand";
import type { CSSProperties, ReactNode } from "react";
import type { InlinePicture, Picture, ShareArt } from "@/lib/art";

/**
 * The picture other apps show when a page of the site is shared (Open Graph and X cards). It is
 * drawn by next/og, which knows only inline styles and flexbox, so this file styles with the
 * brand's tokens directly instead of Tailwind. It shows the game's own art, as the home page does:
 * a level screenshot behind, BlockBro's idle frame in front, the pitch on a panel (public/art/).
 */

/** The size every share card is drawn at: the 1.91:1 that Open Graph and X expect. */
export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const;

/** The outlines and hard shadows, at the card's size (twice the site's). */
const OUTLINE = BORDERS.thick * 2;
const DROP = SHADOWS.xl.offsetY;

/** The game's crate, the site's icon, from an inlined picture (lib/read-art.ts). */
export function BlockIcon({ block, size }: { readonly block: InlinePicture<Picture>; readonly size: number }) {
  const height = (size * block.picture.height) / block.picture.width;
  // next/og draws <img>; next/image has no meaning there.
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" src={block.dataUrl} width={size} height={height} />;
}

/** "BlockBro", "Bro" in cap red, as the site header draws it. */
export function ShareWordmark({ size }: { readonly size: number }) {
  return (
    <div style={{ display: "flex", fontSize: size, fontWeight: FONT.weights.bold, lineHeight: 1, letterSpacing: -size / 40 }}>
      <span style={{ color: PALETTE.ink }}>Block</span>
      <span style={{ color: PALETTE.capRed }}>Bro</span>
    </div>
  );
}

/** A chunky button-shaped label, like the site's "Play now". */
function ActionPill({ children, size }: { readonly children: ReactNode; readonly size: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        alignSelf: "flex-start",
        padding: "16px 32px 18px 28px",
        borderRadius: RADII.xl,
        border: `${OUTLINE}px solid ${PALETTE.ink}`,
        background: COLORS.primary,
        color: COLORS.primaryForeground,
        boxShadow: `0 ${DROP}px 0 ${PALETTE.ink}`,
        fontSize: size,
        fontWeight: FONT.weights.bold,
      }}
    >
      <svg width={(size * 30) / 36} height={(size * 34) / 36} viewBox="0 0 30 34">
        <path d="M4 3.5v27a2 2 0 0 0 3 1.7l21-13.5a2 2 0 0 0 0-3.4L7 1.8a2 2 0 0 0-3 1.7Z" fill={COLORS.primaryForeground} />
      </svg>
      {children}
    </div>
  );
}

/** A small panel with one number and what it counts. */
function Stat({ label, value, size }: { readonly label: string; readonly value: string; readonly size: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        padding: "12px 18px 14px",
        borderRadius: RADII.lg,
        border: `${OUTLINE}px solid ${PALETTE.ink}`,
        background: COLORS.card,
        boxShadow: `0 ${SHADOWS.lg.offsetY}px 0 ${PALETTE.ink}`,
        color: COLORS.cardForeground,
      }}
    >
      <span style={{ fontSize: size, fontWeight: FONT.weights.bold, lineHeight: 1.1 }}>{value}</span>
      <span style={{ fontSize: Math.round(size * 0.55), fontWeight: FONT.weights.semibold, color: COLORS.mutedForeground }}>
        {label}
      </span>
    </div>
  );
}

export interface ShareCardProps {
  /** The big line. Leave it out on the home page's card, where the wordmark is the headline. */
  readonly title?: string;
  /** Size of the big line, so a long one still fits on two lines. */
  readonly titleSize?: number;
  /** A sentence under it. */
  readonly text: string;
  /** What the pill says. */
  readonly action: string;
  /** Numbers shown under the text, at most three. */
  readonly stats?: readonly { readonly label: string; readonly value: string }[];
  /** The game's art, from lib/read-art.ts. */
  readonly art: ShareArt;
}

/** How big the pitch is drawn inside its panel. */
interface PitchScale {
  readonly wordmark: number;
  readonly text: number;
  readonly action: number;
  readonly stat: number;
  readonly title: number;
}

const PANEL_PITCH: PitchScale = { wordmark: 120, text: 34, action: 30, stat: 28, title: 0.86 };

/** The text: the wordmark or a title, a sentence, and the pill or a row of numbers. */
function Pitch({
  block,
  title,
  titleSize = 104,
  text,
  action,
  stats,
  scale,
}: Omit<ShareCardProps, "art"> & { readonly block: InlinePicture<Picture>; readonly scale: PitchScale }) {
  const titlePixels = Math.round(titleSize * scale.title);
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {title === undefined ? (
        <ShareWordmark size={scale.wordmark} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <BlockIcon block={block} size={56} />
            <ShareWordmark size={48} />
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 18,
              fontSize: titlePixels,
              fontWeight: FONT.weights.bold,
              lineHeight: 1,
              letterSpacing: -titlePixels / 40,
            }}
          >
            {title}
          </div>
        </div>
      )}
      <div style={{ display: "flex", marginTop: 24, fontSize: scale.text, fontWeight: FONT.weights.semibold, lineHeight: 1.25 }}>
        {text}
      </div>
      {stats !== undefined && stats.length > 0 ? (
        <div style={{ display: "flex", gap: 16, marginTop: 28 }}>
          {stats.slice(0, 3).map((stat) => (
            <Stat key={stat.label} {...stat} size={scale.stat} />
          ))}
        </div>
      ) : (
        <div style={{ display: "flex", marginTop: 36 }}>
          <ActionPill size={scale.action}>{action}</ActionPill>
        </div>
      )}
    </div>
  );
}

const CARD: CSSProperties = {
  width: SHARE_CARD_SIZE.width,
  height: SHARE_CARD_SIZE.height,
  display: "flex",
  position: "relative",
  fontFamily: FONT.family,
  color: COLORS.foreground,
};

/** The pitch's panel, from the left edge; the level's player stands behind it. */
const PANEL_WIDTH = 580;

/** How the level screenshot fills the card: its scale, and where its player lands. */
const SCENE_SCALE = 0.7;
const SCENE_PLAYER_X = 580;
/** BlockBro in front of the level, drawn from the game's own idle frame. */
const HERO_HEIGHT = 330;
const HERO_CENTER_X = 872;
const HERO_FEET_Y = 566;

/** A share card: a level screenshot behind, BlockBro in front, the pitch on a panel. */
export function ShareCard({ art, ...pitch }: ShareCardProps) {
  const { picture: shot, dataUrl: shotUrl } = art.scene;
  const sceneWidth = shot.width * SCENE_SCALE;
  const sceneHeight = shot.height * SCENE_SCALE;
  const sceneLeft = Math.min(0, Math.max(SHARE_CARD_SIZE.width - sceneWidth, SCENE_PLAYER_X - shot.focusX * sceneWidth));
  const sceneTop = Math.min(0, Math.max(SHARE_CARD_SIZE.height - sceneHeight, 0));
  const { picture: idle, dataUrl: idleUrl } = art.idle;
  const heroScale = HERO_HEIGHT / idle.height;
  const heroWidth = idle.width * heroScale;
  return (
    <div style={{ ...CARD, background: COLORS.accent, overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws <img> only */}
      <img
        alt=""
        src={shotUrl}
        width={sceneWidth}
        height={sceneHeight}
        style={{ position: "absolute", left: sceneLeft, top: sceneTop }}
      />
      <div
        style={{
          position: "absolute",
          left: HERO_CENTER_X - heroWidth * 0.36,
          top: HERO_FEET_Y - 14,
          width: heroWidth * 0.72,
          height: 24,
          borderRadius: RADII.full,
          background: PALETTE.ink,
          opacity: 0.3,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: HERO_CENTER_X - heroWidth / 2,
          top: HERO_FEET_Y - HERO_HEIGHT,
          width: heroWidth,
          height: HERO_HEIGHT,
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws <img> only */}
        <img alt="" src={idleUrl} width={idle.width * idle.frames * heroScale} height={HERO_HEIGHT} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 48,
          top: 48,
          bottom: 48,
          width: PANEL_WIDTH,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "32px 40px 40px",
          borderRadius: RADII.xl,
          border: `${OUTLINE}px solid ${PALETTE.ink}`,
          background: COLORS.background,
          boxShadow: `0 ${DROP}px 0 ${PALETTE.ink}`,
        }}
      >
        <Pitch {...pitch} block={art.block} scale={PANEL_PITCH} />
      </div>
    </div>
  );
}
