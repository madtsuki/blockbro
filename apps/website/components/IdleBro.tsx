import { PixelArt, type PixelScale } from "@/components/PixelArt";
import { BLOCKBRO_IDLE } from "@/lib/drawings";
import { cn } from "@/lib/utils";

/** The class that places each frame in the loop (globals.css `idle-frame`). */
const FRAME_ORDER = ["[--frame:0]", "[--frame:1]"] as const;

interface IdleBroProps {
  readonly scale: PixelScale;
  /** What a screen reader says; leave it out where the picture only decorates. */
  readonly label?: string;
  readonly className?: string;
}

/**
 * BlockBro breathing, as a code-drawn placeholder until our sprites' licence is decided. Its feet
 * are on the bottom edge. Stands still for players who reduce motion.
 */
export function IdleBro({ scale, label, className }: IdleBroProps) {
  const described = label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label };
  const [standing] = BLOCKBRO_IDLE;
  return (
    <div {...described} className={cn("relative shrink-0", className)}>
      {BLOCKBRO_IDLE.map((rows, index) => (
        <PixelArt
          key={FRAME_ORDER[index]}
          rows={rows}
          scale={scale}
          className={cn("idle-frame absolute inset-0", FRAME_ORDER[index])}
        />
      ))}
      {/* Holds the frames' size; they are stacked on top of it. */}
      <PixelArt rows={standing} scale={scale} className="invisible" />
    </div>
  );
}
