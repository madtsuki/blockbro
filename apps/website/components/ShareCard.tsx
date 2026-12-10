import { BORDERS, COLORS, FONT, PALETTE, RADII, SHADOWS } from "@blockbro/brand";
import type { CSSProperties, ReactNode } from "react";
import { BLOCKBRO_IDLE, CLOUD, CRATE, DOOR_CLOSED, KEY, SPARKLE } from "@/lib/drawings";
import { pixelDataUrl, pixelSize } from "@/lib/pixel-art";
import type { ShareArt } from "@/lib/art";

/**
 * The picture other apps show when a page of the site is shared (Open Graph and X cards). It is
 * drawn by next/og, which knows only inline styles and flexbox, so this file styles with the
 * brand's tokens directly instead of Tailwind. With the private assets it shows the game's own art,
 * as the home page does: a level screenshot (the Asset Store scenery only ever flattened into it)
 * and BlockBro's idle frame. Without them (forks, CI) it draws the code-drawn stand-ins.
 */

/** The size every share card is drawn at: the 1.91:1 that Open Graph and X expect. */
export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const;

/** Card pixels per drawing pixel: one whole number for the whole card, so it reads as one game. */
const PIXEL = 8;

/** Where the grass starts, from the top. */
const GROUND_TOP = 520;

/** The outlines and hard shadows, at the card's size (twice the site's). */
const OUTLINE = BORDERS.thick * 2;
const DROP = SHADOWS.xl.offsetY;

type Rows = readonly string[];

interface Placed {
  readonly rows: Rows;
  /** Left edge and the bottom edge it stands on, in card pixels. */
  readonly x: number;
  readonly bottom: number;
}

/** A pixel drawing at the card's pixel size, standing on `bottom`. */
function Drawing({ rows, x, bottom }: Placed) {
  const { width, height } = pixelSize(rows);
  return (
    // next/og draws <img>; next/image has no meaning there.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt=""
      src={pixelDataUrl(rows)}
      width={width * PIXEL}
      height={height * PIXEL}
      style={{ position: "absolute", left: x, top: bottom - height * PIXEL }}
    />
  );
}

/** Stacks crates from the ground up; returns the crates and the top of the stack. */
function crateStack(x: number, count: number): { readonly crates: Placed[]; readonly top: number } {
  const height = pixelSize(CRATE).height * PIXEL;
  const crates = Array.from({ length: count }, (_unused, level) => ({ rows: CRATE, x, bottom: GROUND_TOP - level * height }));
  return { crates, top: GROUND_TOP - count * height };
}

const CRATE_WIDTH = pixelSize(CRATE).width * PIXEL;
const [STANDING] = BLOCKBRO_IDLE;

function sky(): Placed[] {
  return [
    { rows: CLOUD, x: 56, bottom: 92 },
    { rows: CLOUD, x: 560, bottom: 128 },
    { rows: CLOUD, x: 1000, bottom: 74 },
  ];
}

/** What stands in the right half of the card. */
export type ShareScene = "climb" | "podium";

/** BlockBro on a pyramid of crates, the key in reach and a door waiting: the game in one picture. */
function climb(): Placed[] {
  const left = 696;
  const bottomRow = [...crateStack(left, 1).crates, ...crateStack(left + CRATE_WIDTH, 1).crates];
  const upper = { rows: CRATE, x: left + CRATE_WIDTH / 2, bottom: GROUND_TOP - CRATE_WIDTH };
  return [
    ...bottomRow,
    upper,
    { rows: STANDING, x: upper.x, bottom: upper.bottom - CRATE_WIDTH },
    { rows: KEY, x: 952, bottom: 224 },
    { rows: SPARKLE, x: 920, bottom: 168 },
    { rows: SPARKLE, x: 1080, bottom: 152 },
    { rows: SPARKLE, x: 1048, bottom: 256 },
    { rows: DOOR_CLOSED, x: 1048, bottom: GROUND_TOP },
  ];
}

/** Places on the podium, left to right: crates high, and the place's number. */
const PODIUM = [
  { crates: 1, place: 2 },
  { crates: 2, place: 1 },
  { crates: 1, place: 3 },
] as const;

const PODIUM_LEFT = 688;

/** BlockBro on the top step of a podium of crates. */
function podium(): Placed[] {
  const stacks = PODIUM.map((step, index) => crateStack(PODIUM_LEFT + index * (CRATE_WIDTH + PIXEL), step.crates));
  const winner = stacks[1];
  const placed: Placed[] = stacks.flatMap((stack) => stack.crates);
  if (winner !== undefined) {
    placed.push({ rows: STANDING, x: PODIUM_LEFT + CRATE_WIDTH + PIXEL, bottom: winner.top });
    placed.push({ rows: SPARKLE, x: PODIUM_LEFT + CRATE_WIDTH - 2 * PIXEL, bottom: winner.top - 18 * PIXEL });
    placed.push({ rows: SPARKLE, x: PODIUM_LEFT + 2 * CRATE_WIDTH + 2 * PIXEL, bottom: winner.top - 12 * PIXEL });
  }
  return placed;
}

const PLACE_COLORS: Readonly<Record<number, string>> = { 1: PALETTE.gold, 2: PALETTE.paper, 3: PALETTE.sand };

/** The podium's place numbers, on the bottom crate of each stack. */
function PodiumBadges() {
  return (
    <>
      {PODIUM.map((step, index) => (
        <div
          key={step.place}
          style={{
            position: "absolute",
            left: PODIUM_LEFT + index * (CRATE_WIDTH + PIXEL) + CRATE_WIDTH / 2 - 36,
            top: GROUND_TOP - CRATE_WIDTH / 2 - 36,
            width: 72,
            height: 72,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: RADII.full,
            border: `${OUTLINE}px solid ${PALETTE.ink}`,
            background: PLACE_COLORS[step.place],
            color: PALETTE.ink,
            fontSize: 40,
            fontWeight: FONT.weights.bold,
          }}
        >
          {step.place}
        </div>
      ))}
    </>
  );
}

/** Grass over earth along the bottom of the card. */
function Ground() {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: GROUND_TOP,
        bottom: 0,
        display: "flex",
        flexDirection: "column",
        borderTop: `${OUTLINE}px solid ${PALETTE.ink}`,
      }}
    >
      <div style={{ height: 3 * PIXEL, background: PALETTE.leaf, borderBottom: `${OUTLINE}px solid ${PALETTE.ink}` }} />
      <div style={{ flex: 1, background: PALETTE.wood }} />
    </div>
  );
}

/** The store icon's block: cap red with a cream glint, the shadow underneath. */
export function BlockIcon({ size }: { readonly size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <rect x="4" y="4" width="56" height="56" rx="10" fill={PALETTE.capRed} />
      <path d="M4 44h56v6a10 10 0 0 1-10 10H14A10 10 0 0 1 4 50Z" fill={PALETTE.capShadow} />
      <path d="M14 16h20" stroke={PALETTE.cream} strokeWidth="6" strokeLinecap="round" />
      <rect x="4" y="4" width="56" height="56" rx="10" fill="none" stroke={PALETTE.ink} strokeWidth="5" />
    </svg>
  );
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
  readonly scene: ShareScene;
  /** Numbers shown under the text, at most three. */
  readonly stats?: readonly { readonly label: string; readonly value: string }[];
  /** The game's art, from lib/read-art.ts; null without the private assets. */
  readonly art?: ShareArt | null;
}

const COLUMN: CSSProperties = {
  position: "absolute",
  left: 72,
  top: 0,
  width: 600,
  height: GROUND_TOP,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  color: COLORS.foreground,
};

/** The text: the wordmark or a title, a sentence, and the pill or a row of numbers. */
/** How big the pitch is drawn: across the open sky, or inside the narrower panel over the game's art. */
interface PitchScale {
  readonly wordmark: number;
  readonly text: number;
  readonly action: number;
  readonly stat: number;
  readonly title: number;
}

const OPEN_PITCH: PitchScale = { wordmark: 140, text: 38, action: 36, stat: 40, title: 1 };
const PANEL_PITCH: PitchScale = { wordmark: 120, text: 34, action: 30, stat: 28, title: 0.86 };

function Pitch({
  title,
  titleSize = 104,
  text,
  action,
  stats,
  scale,
}: Omit<ShareCardProps, "scene" | "art"> & { readonly scale: PitchScale }) {
  const titlePixels = Math.round(titleSize * scale.title);
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {title === undefined ? (
        <ShareWordmark size={scale.wordmark} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <BlockIcon size={56} />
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

/** The stand-in card: the pitch over a pixel-art sky, a scene drawn in code on the right. */
function DrawnCard({ scene, ...pitch }: ShareCardProps) {
  const drawings = [...sky(), ...(scene === "climb" ? climb() : podium())];
  return (
    <div style={{ ...CARD, background: COLORS.accent }}>
      {drawings.map((drawing) => (
        <Drawing key={`${drawing.x},${drawing.bottom},${drawing.rows.length}`} {...drawing} />
      ))}
      {scene === "podium" ? <PodiumBadges /> : null}
      <Ground />
      <div style={COLUMN}>
        <Pitch {...pitch} scale={OPEN_PITCH} />
      </div>
    </div>
  );
}

/** The pitch's panel, from the left edge; the level's player stands behind it. */
const PANEL_WIDTH = 580;

/** How the level screenshot fills the card: its scale, and where its player lands. */
const SCENE_SCALE = 0.7;
const SCENE_PLAYER_X = 580;
/** BlockBro in front of the level, drawn from the game's own idle frame. */
const HERO_HEIGHT = 330;
const HERO_CENTER_X = 872;
const HERO_FEET_Y = 566;

/** The card with the game's art: a level screenshot behind, BlockBro in front, the pitch on a panel. */
function ArtCard({ art, ...pitch }: ShareCardProps & { readonly art: ShareArt }) {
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
        <Pitch {...pitch} scale={PANEL_PITCH} />
      </div>
    </div>
  );
}

/**
 * A share card. With the private assets installed (public/art/, lib/read-art.ts) it shows the
 * game's own art; without them, the code-drawn stand-ins.
 */
export function ShareCard({ art, ...props }: ShareCardProps) {
  return art === null || art === undefined ? <DrawnCard {...props} /> : <ArtCard {...props} art={art} />;
}
