export const BREAKPOINTS = {
  xs: "480px",
  sm: "640px",
  md: "768px",
  lg: "1024px",
  xl: "1280px",
  "2xl": "1500px",
} as const;

const BLACK = "0 0 0";
const INK = "from var(--color-additional-950) r g b";

export type BoxShadowPartType = [geometry: string, color: string, alpha: number];

/** `shadow-<key>` of the kit's Tailwind preset, part by part; each part is `<geometry> rgb(<color> / <alpha>)`. */
export const BOX_SHADOWS: Record<string, BoxShadowPartType[]> = {
  DEFAULT: [
    ["0 1px 3px 0", BLACK, 0.1],
    ["0 1px 2px -1px", BLACK, 0.1],
  ],
  0: [
    ["0 1px 3px 0", INK, 0.1],
    ["0 1px 2px -1px", INK, 0.1],
  ],
  sm: [["0 1px 2px 0", INK, 0.05]],
  md: [
    ["0 4px 6px 0", INK, 0.1],
    ["0 2px 4px -2px", INK, 0.1],
  ],
  lg: [
    ["0 6px 15px 0", INK, 0.1],
    ["0 4px 6px -4px", INK, 0.1],
  ],
  xl: [
    ["0 8px 25px 0", INK, 0.1],
    ["0 8px 10px -6px", INK, 0.1],
  ],
  "2xl": [["0 10px 50px 0", INK, 0.25]],
  inner: [["inset 0 2px 4px 0", INK, 0.05]],
};
