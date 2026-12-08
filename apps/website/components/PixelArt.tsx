import { PIXEL_COLORS, pixelRuns, pixelSize } from "@/lib/pixel-art";
import { cn } from "@/lib/utils";

/** Screen pixels per drawing pixel: whole numbers only, so every pixel stays a crisp square. */
export type PixelScale = 6 | 8 | 10 | 12;

interface PixelArtProps {
  readonly rows: readonly string[];
  readonly scale: PixelScale;
  /** What a screen reader says; leave it out where the picture only decorates. */
  readonly label?: string | undefined;
  readonly className?: string | undefined;
}

/** A pixel drawing from lib/drawings.ts as an SVG, in the brand's palette. */
export function PixelArt({ rows, scale, label, className }: PixelArtProps) {
  const { width, height } = pixelSize(rows);
  const described = label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label };
  return (
    <svg
      {...described}
      viewBox={`0 0 ${width} ${height}`}
      width={width * scale}
      height={height * scale}
      shapeRendering="crispEdges"
      className={cn("block shrink-0", className)}
    >
      {pixelRuns(rows).map((run) => (
        <rect
          key={`${run.x},${run.y}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height={1}
          fill={PIXEL_COLORS[run.color]}
        />
      ))}
    </svg>
  );
}
