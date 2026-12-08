import type { KeyShape, KeyStyle } from "@blockbro/brand";
import { cn } from "@/lib/utils";

interface ShapeDrawing {
  /** Outline on a 48 by 48 grid. */
  readonly path: string;
  /** Where the number sits inside the shape. */
  readonly numberX: number;
  readonly numberY: number;
  readonly numberSize: number;
}

/** The key shapes from @blockbro/brand, drawn fat enough to hold the key's number. */
const SHAPES: Record<KeyShape, ShapeDrawing> = {
  circle: { path: "M24 4a20 20 0 1 1 0 40a20 20 0 1 1 0-40Z", numberX: 24, numberY: 24, numberSize: 22 },
  triangle: { path: "M24 3 46 43H2Z", numberX: 24, numberY: 31, numberSize: 19 },
  square: {
    path: "M9 5h30a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z",
    numberX: 24,
    numberY: 24,
    numberSize: 22,
  },
  diamond: { path: "M24 2 46 24 24 46 2 24Z", numberX: 24, numberY: 24, numberSize: 20 },
  star: {
    path: "M24 4 31.05 16.29 44.92 19.2 35.41 29.71 36.93 43.8 24 38 11.07 43.8 12.59 29.71 3.08 19.2 16.95 16.29Z",
    numberX: 24,
    numberY: 27.5,
    numberSize: 17,
  },
  heart: {
    path: "M24 44S4 31 4 16C4 9 9 5 15 5c4 0 7 2 9 5 2-3 5-5 9-5 6 0 11 4 11 11 0 15-20 28-20 28Z",
    numberX: 24,
    numberY: 21,
    numberSize: 20,
  },
  plus: { path: "M16 3h16v13h13v16H32v13H16V32H3V16h13Z", numberX: 24, numberY: 24, numberSize: 18 },
  crescent: {
    path: "M24 4A20 20 0 1 0 43.92 25.74 15 15 0 0 1 24 4Z",
    numberX: 17,
    numberY: 30.5,
    numberSize: 17,
  },
  drop: {
    path: "M24 3S8 21 8 30a16 16 0 0 0 32 0C40 21 24 3 24 3Z",
    numberX: 24,
    numberY: 31,
    numberSize: 19,
  },
};

interface KeyBadgeProps {
  readonly keyStyle: KeyStyle;
  readonly className?: string;
}

/**
 * A key's colour, shape and number together, so it never relies on colour alone. Colours come
 * from the brand variables (`--bb-key-<n>`), the shape and name from @blockbro/brand.
 */
export function KeyBadge({ keyStyle, className }: KeyBadgeProps) {
  const shape = SHAPES[keyStyle.shape];
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label={`Key ${keyStyle.number}: ${keyStyle.name} ${keyStyle.shape}`}
      className={cn("size-20 overflow-visible", className)}
    >
      <path
        d={shape.path}
        fill={`var(--bb-key-${keyStyle.number})`}
        stroke="var(--bb-color-border)"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <text
        x={shape.numberX}
        y={shape.numberY}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={shape.numberSize}
        fontWeight={700}
        fill={`var(--bb-key-${keyStyle.number}-number)`}
      >
        {keyStyle.number}
      </text>
    </svg>
  );
}
