import Image from "next/image";
import type { CSSProperties } from "react";
import type { Strip } from "@/lib/art";
import { cn } from "@/lib/utils";

/** Inline styles that also set CSS custom properties. */
type StripStyle = CSSProperties & Readonly<Record<`--${string}`, string>>;

interface IdleStripProps {
  readonly strip: Strip;
  /** What a screen reader says; leave it out where the picture only decorates. */
  readonly label?: string;
  /** Sets the height (`h-40`); the width follows from one frame's shape. */
  readonly className?: string;
}

/**
 * BlockBro breathing, from the game's own frames (lib/art.ts): the frames sit side by side in one
 * picture, which slides one frame at a time (globals.css `strip-frames`). Stands still for players
 * who reduce motion.
 */
export function IdleStrip({ strip, label, className }: IdleStripProps) {
  const described = label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label };
  const style: StripStyle = {
    aspectRatio: `${String(strip.width)} / ${String(strip.height)}`,
    "--frames": String(strip.frames),
    "--loop": `${String(strip.seconds)}s`,
  };
  return (
    <div {...described} className={cn("relative shrink-0 overflow-hidden", className)} style={style}>
      <Image
        src={strip.src}
        alt=""
        width={strip.width * strip.frames}
        height={strip.height}
        unoptimized
        className="strip-frames absolute inset-y-0 left-0 h-full max-w-none"
      />
    </div>
  );
}
