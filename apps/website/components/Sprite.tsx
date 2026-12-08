import { PixelArt, type PixelScale } from "@/components/PixelArt";
import { CRATE, DOOR_CLOSED, KEY } from "@/lib/drawings";

/**
 * The game's objects as code-drawn placeholders. Our sprites take their place once the art's
 * licence is decided (docs/MIGRATION.md D3).
 */
export const SPRITES = {
  key: KEY,
  doorClosed: DOOR_CLOSED,
  blockCrate: CRATE,
} as const;

export type SpriteName = keyof typeof SPRITES;

interface SpriteProps {
  readonly name: SpriteName;
  readonly scale: PixelScale;
  /** Empty when the sprite only decorates text that says the same thing. */
  readonly alt: string;
  readonly className?: string;
}

/** A sprite at a whole-number scale. It never shrinks to fit; its container clips it instead. */
export function Sprite({ name, scale, alt, className }: SpriteProps) {
  return <PixelArt rows={SPRITES[name]} scale={scale} label={alt === "" ? undefined : alt} className={className} />;
}
