import { BORDERS } from "@blockbro/brand";
import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const BORDER_WIDTHS = Object.keys(BORDERS);
const BORDER_SIDES = ["x", "y", "s", "e", "bs", "be", "t", "r", "b", "l"] as const;

/**
 * tailwind-merge that knows the brand's border widths (`border-thick`, `border-b-thick`): left to
 * itself it reads them as border colours, and `border-thick border-border` loses the width.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "border-w": [{ border: BORDER_WIDTHS }],
      ...Object.fromEntries(BORDER_SIDES.map((side) => [`border-w-${side}`, [{ [`border-${side}`]: BORDER_WIDTHS }]])),
    },
  },
});

/** Joins class names; later Tailwind classes win over earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
