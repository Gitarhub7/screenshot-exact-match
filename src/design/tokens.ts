/**
 * Platform-neutral design tokens for web and the later Expo app.
 * Web maps these values to CSS variables; React Native should import the same object.
 * Colors stay in oklch so both platforms share one palette.
 */

export const brand = {
  name: "Gitarhub",
  wordmarkSuffix: ".",
} as const;

/** Simple wordmark geometry. Replace the mark paths when a drawn logo exists. */
export const logo = {
  markSize: 28,
  wordmarkTracking: "-0.02em",
  suffixColor: "primary",
} as const;

export const colors = {
  background: "oklch(0.165 0.008 60)",
  foreground: "oklch(0.945 0.012 85)",
  card: "oklch(0.205 0.009 60)",
  cardForeground: "oklch(0.945 0.012 85)",
  popover: "oklch(0.225 0.01 60)",
  primary: "oklch(0.79 0.145 68)",
  primaryForeground: "oklch(0.19 0.03 60)",
  secondary: "oklch(0.255 0.01 60)",
  secondaryForeground: "oklch(0.945 0.012 85)",
  muted: "oklch(0.245 0.009 60)",
  mutedForeground: "oklch(0.72 0.02 80)",
  accent: "oklch(0.29 0.02 65)",
  accentForeground: "oklch(0.96 0.012 85)",
  destructive: "oklch(0.66 0.19 25)",
  destructiveForeground: "oklch(0.98 0.005 80)",
  border: "oklch(1 0 0 / 10%)",
  input: "oklch(1 0 0 / 16%)",
  ring: "oklch(0.79 0.145 68)",
  chart1: "oklch(0.79 0.145 68)",
  chart2: "oklch(0.7 0.09 150)",
  chart3: "oklch(0.72 0.02 80)",
  chart4: "oklch(0.6 0.1 40)",
  chart5: "oklch(0.85 0.08 90)",
  sidebar: "oklch(0.185 0.008 60)",
  fretboard: "oklch(0.235 0.028 50)",
  fretboardEdge: "oklch(0.3 0.03 50)",
  fretWire: "oklch(0.62 0.02 85)",
  guitarString: "oklch(0.8 0.035 88)",
  inlay: "oklch(0.42 0.025 70)",
  tone: "oklch(0.9 0.02 85)",
  toneForeground: "oklch(0.2 0.02 60)",
  scaleNote: "oklch(0.36 0.02 65)",
  extraTone: "oklch(0.62 0.08 250)",
  target: "oklch(0.79 0.145 68)",
  played: "oklch(0.63 0.22 25)",
  success: "oklch(0.74 0.12 150)",
  warning: "oklch(0.8 0.14 85)",
  error: "oklch(0.66 0.19 25)",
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
  soft: "0 12px 32px -18px oklch(0 0 0 / 70%)",
  raised: "0 18px 40px -20px oklch(0 0 0 / 78%)",
} as const;

export const motion = {
  fast: "120ms",
  base: "180ms",
  pulse: "1.6s",
} as const;

export const tokens = {
  brand,
  logo,
  colors,
  semantic,
  typography,
  space,
  radius,
  elevation,
  motion,
} as const;

export type DesignTokens = typeof tokens;
