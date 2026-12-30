/**
 * Platform-neutral design tokens for web and the later Expo app.
 * Web maps these values to CSS variables; React Native should import the same object.
 * Colors stay in oklch so both platforms share one palette.
 */

export const brand = {
  name: "Gitarhub",
  wordmark: "gitarhub",
  wordmarkSuffix: "",
  slogan: "Du kennst die Akkorde. Jetzt mach Musik daraus.",
  lead: "Lerne über echte Akkordfolgen welche Töne wann passen bis du frei in jeder Tonart und Lage spielst.",
} as const;

/** Open ring with an amber dot. No instrument in the mark. */
export const logo = {
  markSize: 28,
  wordmarkTracking: "-0.03em",
  suffixColor: "primary",
} as const;

export const colors = {
  background: "oklch(0.128 0.024 48)",
  foreground: "oklch(0.945 0.02 85)",
  card: "oklch(0.188 0.026 50)",
  cardForeground: "oklch(0.945 0.02 85)",
  popover: "oklch(0.208 0.026 50)",
  primary: "oklch(0.79 0.148 70)",
  primaryForeground: "oklch(0.18 0.03 55)",
  secondary: "oklch(0.235 0.024 50)",
  secondaryForeground: "oklch(0.945 0.02 85)",
  muted: "oklch(0.225 0.022 50)",
  mutedForeground: "oklch(0.72 0.025 75)",
  accent: "oklch(0.26 0.03 55)",
  accentForeground: "oklch(0.96 0.018 85)",
  destructive: "oklch(0.64 0.2 25)",
  destructiveForeground: "oklch(0.98 0.005 80)",
  border: "oklch(0.72 0.04 65 / 18%)",
  input: "oklch(0.72 0.04 65 / 24%)",
  ring: "oklch(0.79 0.148 70)",
  chart1: "oklch(0.79 0.148 70)",
  chart2: "oklch(0.74 0.13 150)",
  chart3: "oklch(0.72 0.025 75)",
  chart4: "oklch(0.62 0.12 40)",
  chart5: "oklch(0.86 0.08 90)",
  sidebar: "oklch(0.15 0.024 48)",
  fretboard: "oklch(0.29 0.05 48)",
  fretboardEdge: "oklch(0.2 0.04 44)",
  fretWire: "oklch(0.78 0.015 90)",
  guitarString: "oklch(0.86 0.03 88)",
  inlay: "oklch(0.74 0.04 80)",
  tone: "oklch(0.93 0.018 85)",
  toneForeground: "oklch(0.18 0.025 55)",
  scaleNote: "oklch(0.5 0.022 72)",
  fretScale: "oklch(0.7 0.018 75)",
  fretScaleForeground: "oklch(0.17 0.02 55)",
  extraTone: "oklch(0.62 0.08 250)",
  target: "oklch(0.67 0.19 25)",
  played: "oklch(0.62 0.21 22)",
  success: "oklch(0.74 0.13 150)",
  warning: "oklch(0.82 0.13 85)",
  error: "oklch(0.64 0.2 25)",
} as const;

export const semantic = {
  root: colors.primary,
  chordTone: colors.tone,
  scaleTone: colors.scaleNote,
  extraTone: colors.extraTone,
  target: colors.target,
  played: colors.played,
  success: colors.success,
  warning: colors.warning,
  error: colors.error,
} as const;

/** Level rings 1–10: light green through dark brown/red. The number stays visible. */
export const levelColors = [
  "oklch(0.84 0.14 145)",
  "oklch(0.80 0.15 130)",
  "oklch(0.84 0.16 105)",
  "oklch(0.80 0.16 85)",
  "oklch(0.74 0.16 60)",
  "oklch(0.68 0.16 48)",
  "oklch(0.56 0.12 42)",
  "oklch(0.48 0.12 36)",
  "oklch(0.42 0.14 30)",
  "oklch(0.38 0.16 25)",
] as const;

export const typography = {
  sans: '"Manrope", ui-sans-serif, system-ui, sans-serif',
  display: '"Fraunces", ui-serif, Georgia, serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
  size: {
    xs: "0.75rem",
    sm: "0.875rem",
    md: "1rem",
    lg: "1.125rem",
    xl: "1.25rem",
    "2xl": "1.5rem",
    "3xl": "1.875rem",
    "4xl": "2.25rem",
  },
  weight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    tight: 1.2,
    snug: 1.35,
    normal: 1.5,
  },
} as const;

export const space = {
  0: "0",
  1: "0.25rem",
  2: "0.5rem",
  3: "0.75rem",
  4: "1rem",
  5: "1.25rem",
  6: "1.5rem",
  8: "2rem",
  10: "2.5rem",
  12: "3rem",
} as const;

export const radius = {
  sm: "0.5rem",
  md: "0.625rem",
  lg: "0.75rem",
  xl: "1rem",
  "2xl": "1.25rem",
} as const;

export const elevation = {
  none: "none",
  soft: "0 14px 36px -20px oklch(0 0 0 / 72%)",
  raised: "0 28px 56px -24px oklch(0 0 0 / 80%)",
} as const;

export const motion = {
  fast: "120ms",
  base: "220ms",
  pulse: "1.6s",
  tilt: "15deg",
  tiltMobile: "7deg",
  tiltReduced: "3deg",
  heroTilt: "32deg",
  heroTiltMobile: "18deg",
  heroTiltReduced: "4deg",
} as const;

export const tokens = {
  brand,
  logo,
  colors,
  semantic,
  levelColors,
  typography,
  space,
  radius,
  elevation,
  motion,
} as const;

export type DesignTokens = typeof tokens;
