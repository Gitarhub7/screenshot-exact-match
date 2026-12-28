import { colors, elevation, radius, typography } from "./tokens";

/** CSS custom properties consumed by the Tailwind theme in `src/styles.css`. */
export function webTokenCss(): string {
  return `:root {
  color-scheme: dark;
  --radius: ${radius.lg};
  --background: ${colors.background};
  --foreground: ${colors.foreground};
  --card: ${colors.card};
  --card-foreground: ${colors.cardForeground};
  --popover: ${colors.popover};
  --popover-foreground: ${colors.cardForeground};
  --primary: ${colors.primary};
  --primary-foreground: ${colors.primaryForeground};
  --secondary: ${colors.secondary};
  --secondary-foreground: ${colors.secondaryForeground};
  --muted: ${colors.muted};
  --muted-foreground: ${colors.mutedForeground};
  --accent: ${colors.accent};
  --accent-foreground: ${colors.accentForeground};
  --destructive: ${colors.destructive};
  --destructive-foreground: ${colors.destructiveForeground};
  --border: ${colors.border};
  --input: ${colors.input};
  --ring: ${colors.ring};
  --chart-1: ${colors.chart1};
  --chart-2: ${colors.chart2};
  --chart-3: ${colors.chart3};
  --chart-4: ${colors.chart4};
  --chart-5: ${colors.chart5};
  --sidebar: ${colors.sidebar};
  --sidebar-foreground: ${colors.foreground};
  --sidebar-primary: ${colors.primary};
  --sidebar-primary-foreground: ${colors.primaryForeground};
  --sidebar-accent: ${colors.accent};
  --sidebar-accent-foreground: ${colors.accentForeground};
  --sidebar-border: ${colors.border};
  --sidebar-ring: ${colors.ring};
  --fretboard: ${colors.fretboard};
  --fretboard-edge: ${colors.fretboardEdge};
  --fret-wire: ${colors.fretWire};
  --guitar-string: ${colors.guitarString};
  --inlay: ${colors.inlay};
  --tone: ${colors.tone};
  --tone-foreground: ${colors.toneForeground};
  --scale-note: ${colors.scaleNote};
  --extra-tone: ${colors.extraTone};
  --target: ${colors.target};
  --played: ${colors.played};
  --success: ${colors.success};
  --warning: ${colors.warning};
  --error: ${colors.error};
  --shadow-soft: ${elevation.soft};
  --font-sans: ${typography.sans};
  --font-display: ${typography.display};
  --font-mono: ${typography.mono};
}`;
}
