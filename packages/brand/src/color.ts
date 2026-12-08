/**
 * Colour maths for the brand checks: WCAG contrast, colour-vision simulation and CIEDE2000
 * colour difference. Pure functions on `#rrggbb` strings.
 */

/** A colour written as `#rrggbb`. */
export type HexColor = `#${string}`;

/** Red, green and blue, each 0 to 1. */
export type Rgb = readonly [number, number, number];

/** CIELAB lightness, green-red and blue-yellow axes. */
export type Lab = readonly [number, number, number];

/** WCAG 2.2 AA minimum for body text (1.4.3). */
export const AA_TEXT = 4.5;

/** WCAG 2.2 AA minimum for large text, focus rings and other parts of the interface (1.4.11). */
export const AA_NON_TEXT = 3;

const HEX_PATTERN = /^#[0-9a-f]{6}$/;

/** Whether a string is a lowercase `#rrggbb` colour, the only form the tokens use. */
export function isHexColor(value: string): value is HexColor {
  return HEX_PATTERN.test(value);
}

/** Reads `#rrggbb` into sRGB channels from 0 to 1. */
export function parseHex(color: HexColor): Rgb {
  if (!isHexColor(color)) {
    throw new Error(`not a lowercase #rrggbb colour: ${color}`);
  }
  const channel = (start: number) => Number.parseInt(color.slice(start, start + 2), 16) / 255;
  return [channel(1), channel(3), channel(5)];
}

function toLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/** sRGB channels to linear light. */
export function linearRgb(color: HexColor): Rgb {
  const [red, green, blue] = parseHex(color);
  return [toLinear(red), toLinear(green), toLinear(blue)];
}

/** Relative luminance as WCAG defines it. */
export function relativeLuminance(color: HexColor): number {
  const [red, green, blue] = linearRgb(color);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG contrast ratio between two colours, from 1 to 21. Order does not matter. */
export function contrastRatio(first: HexColor, second: HexColor): number {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second));
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

/** Of the candidates, the one with the most contrast against the background. */
export function mostReadableOn(background: HexColor, candidates: readonly HexColor[]): HexColor {
  let best: HexColor | undefined;
  let bestRatio = 0;
  for (const candidate of candidates) {
    const ratio = contrastRatio(candidate, background);
    if (ratio > bestRatio) {
      best = candidate;
      bestRatio = ratio;
    }
  }
  if (best === undefined) {
    throw new Error("mostReadableOn needs at least one candidate");
  }
  return best;
}

/** The colour-vision deficiencies the key colours are checked against. */
export const COLOR_VISION_DEFICIENCIES = ["protanopia", "deuteranopia", "tritanopia"] as const;
export type ColorVisionDeficiency = (typeof COLOR_VISION_DEFICIENCIES)[number];
export type ColorVision = "normal" | ColorVisionDeficiency;

type Matrix = readonly [Rgb, Rgb, Rgb];

/**
 * Machado, Oliveira and Fernandes (2009), "A Physiologically-based Model for Simulation of Color
 * Vision Deficiency", severity 1.0 (full dichromacy). Applied to linear RGB.
 */
const SIMULATION: Record<ColorVisionDeficiency, Matrix> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** How a colour looks with the given colour vision, in linear RGB. */
export function simulateColorVision(color: HexColor, vision: ColorVision): Rgb {
  const linear = linearRgb(color);
  if (vision === "normal") {
    return linear;
  }
  const [redRow, greenRow, blueRow] = SIMULATION[vision];
  const apply = (row: Rgb) => clamp01(row[0] * linear[0] + row[1] * linear[1] + row[2] * linear[2]);
  return [apply(redRow), apply(greenRow), apply(blueRow)];
}

/** Linear sRGB to CIELAB under D65. */
export function linearRgbToLab([red, green, blue]: Rgb): Lab {
  const whiteX = 0.95047;
  const whiteZ = 1.08883;
  const xRatio = (0.4124 * red + 0.3576 * green + 0.1805 * blue) / whiteX;
  const yRatio = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  const zRatio = (0.0193 * red + 0.1192 * green + 0.9505 * blue) / whiteZ;
  const epsilon = 216 / 24389;
  const kappa = 24389 / 27;
  const compress = (ratio: number) => (ratio > epsilon ? Math.cbrt(ratio) : (kappa * ratio + 16) / 116);
  const fx = compress(xRatio);
  const fy = compress(yRatio);
  const fz = compress(zRatio);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

const DEGREES = Math.PI / 180;

function hueDegrees(blueYellow: number, greenRed: number): number {
  if (blueYellow === 0 && greenRed === 0) {
    return 0;
  }
  const hue = Math.atan2(blueYellow, greenRed) / DEGREES;
  return hue < 0 ? hue + 360 : hue;
}

/**
 * CIEDE2000 colour difference (Sharma, Wu and Dalal, 2005). About 2 is just noticeable side by
 * side; 10 and more reads as a different colour at a glance.
 */
export function deltaE2000(first: Lab, second: Lab): number {
  const [lightness1, greenRed1, blueYellow1] = first;
  const [lightness2, greenRed2, blueYellow2] = second;
  const chroma1 = Math.hypot(greenRed1, blueYellow1);
  const chroma2 = Math.hypot(greenRed2, blueYellow2);
  const chromaMean7 = ((chroma1 + chroma2) / 2) ** 7;
  const gain = 0.5 * (1 - Math.sqrt(chromaMean7 / (chromaMean7 + 25 ** 7)));
  const greenRedPrime1 = (1 + gain) * greenRed1;
  const greenRedPrime2 = (1 + gain) * greenRed2;
  const chromaPrime1 = Math.hypot(greenRedPrime1, blueYellow1);
  const chromaPrime2 = Math.hypot(greenRedPrime2, blueYellow2);
  const huePrime1 = hueDegrees(blueYellow1, greenRedPrime1);
  const huePrime2 = hueDegrees(blueYellow2, greenRedPrime2);

  const lightnessDelta = lightness2 - lightness1;
  const chromaDelta = chromaPrime2 - chromaPrime1;
  let hueAngleDelta = 0;
  if (chromaPrime1 * chromaPrime2 !== 0) {
    hueAngleDelta = huePrime2 - huePrime1;
    if (hueAngleDelta > 180) {
      hueAngleDelta -= 360;
    } else if (hueAngleDelta < -180) {
      hueAngleDelta += 360;
    }
  }
  const hueDelta = 2 * Math.sqrt(chromaPrime1 * chromaPrime2) * Math.sin((hueAngleDelta / 2) * DEGREES);

  const lightnessMean = (lightness1 + lightness2) / 2;
  const chromaPrimeMean = (chromaPrime1 + chromaPrime2) / 2;
  let hueMean = huePrime1 + huePrime2;
  if (chromaPrime1 * chromaPrime2 !== 0) {
    if (Math.abs(huePrime1 - huePrime2) > 180) {
      hueMean += hueMean < 360 ? 360 : -360;
    }
    hueMean /= 2;
  }

  const hueWeight =
    1 -
    0.17 * Math.cos((hueMean - 30) * DEGREES) +
    0.24 * Math.cos(2 * hueMean * DEGREES) +
    0.32 * Math.cos((3 * hueMean + 6) * DEGREES) -
    0.2 * Math.cos((4 * hueMean - 63) * DEGREES);
  const rotationAngle = 30 * Math.exp(-(((hueMean - 275) / 25) ** 2));
  const chromaPrimeMean7 = chromaPrimeMean ** 7;
  const rotationChroma = 2 * Math.sqrt(chromaPrimeMean7 / (chromaPrimeMean7 + 25 ** 7));
  const lightnessScale = 1 + (0.015 * (lightnessMean - 50) ** 2) / Math.sqrt(20 + (lightnessMean - 50) ** 2);
  const chromaScale = 1 + 0.045 * chromaPrimeMean;
  const hueScale = 1 + 0.015 * chromaPrimeMean * hueWeight;
  const rotation = -Math.sin(2 * rotationAngle * DEGREES) * rotationChroma;

  const lightnessTerm = lightnessDelta / lightnessScale;
  const chromaTerm = chromaDelta / chromaScale;
  const hueTerm = hueDelta / hueScale;
  return Math.sqrt(lightnessTerm ** 2 + chromaTerm ** 2 + hueTerm ** 2 + rotation * chromaTerm * hueTerm);
}

/** How different two colours look to someone with the given colour vision (CIEDE2000). */
export function perceivedDifference(first: HexColor, second: HexColor, vision: ColorVision): number {
  return deltaE2000(
    linearRgbToLab(simulateColorVision(first, vision)),
    linearRgbToLab(simulateColorVision(second, vision)),
  );
}
