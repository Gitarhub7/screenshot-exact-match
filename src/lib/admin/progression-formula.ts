/** Roman-numeral formulas for the admin editor, written the way `romanNumeral` prints them. */
import { type ChordSpec, romanNumeral } from "@/music/core/progression";
import type { ChordQuality, IntervalName, Mode } from "@/music/core/theory";

export const MIN_CHORDS = 2;
export const MAX_CHORDS = 16;

type Triad = "maj" | "m" | "dim" | "aug";

interface Degree {
  root: IntervalName;
  triads: Triad[];
}

const DEGREES: Record<Mode, Degree[]> = {
  major: [
    { root: "1", triads: ["maj"] },
    { root: "2", triads: ["m"] },
    { root: "3", triads: ["m"] },
    { root: "4", triads: ["maj"] },
    { root: "5", triads: ["maj"] },
    { root: "6", triads: ["m"] },
    { root: "7", triads: ["dim"] },
  ],
  minor: [
    { root: "1", triads: ["m"] },
    { root: "2", triads: ["dim"] },
    { root: "b3", triads: ["maj", "aug"] },
    // Major IV is a common borrowed color in minor rock progressions.
    { root: "4", triads: ["m", "maj"] },
    // The major dominant and the leading-tone chord come from harmonic minor.
    { root: "5", triads: ["m", "maj"] },
    { root: "b6", triads: ["maj"] },
    { root: "b7", triads: ["maj"] },
    { root: "7", triads: ["dim"] },
  ],
};

function qualitiesFor(degree: Degree, triad: Triad, mode: Mode): ChordQuality[] {
  switch (triad) {
    case "maj": {
      const common: ChordQuality[] = ["maj", "sus2", "sus4", "add9", "6"];
      const dominant = degree.root === "5";
      const mixolydian = mode === "minor" && degree.root === "b7";
      if (dominant) return [...common, "7"];
      return mixolydian ? [...common, "7", "maj7"] : [...common, "maj7"];
    }
    case "m":
      return ["m", "m7", "m6"];
    case "dim":
      return degree.root === "7" && mode === "minor" ? ["dim", "dim7", "m7b5"] : ["dim", "m7b5"];
    case "aug":
      return ["aug"];
  }
}

function allowedSpecs(mode: Mode): ChordSpec[] {
  const seen = new Set<string>();
  const specs: ChordSpec[] = [];
  for (const degree of DEGREES[mode]) {
    for (const triad of degree.triads) {
      for (const quality of qualitiesFor(degree, triad, mode)) {
        const id = `${degree.root}.${quality}`;
        if (seen.has(id)) continue;
        seen.add(id);
        specs.push({ root: degree.root, quality });
      }
    }
  }
  return specs;
}

/** The plain triads of a mode, for quick entry and help text. */
export function basicDegrees(mode: Mode): string[] {
  return DEGREES[mode].flatMap((degree) =>
    degree.triads
      .filter((triad) => triad !== "aug")
      .map((quality) => romanNumeral({ root: degree.root, quality }, mode)),
  );
}

export function isValidDegree(spec: ChordSpec, mode: Mode): boolean {
  return allowedSpecs(mode).some(
    (allowed) => allowed.root === spec.root && allowed.quality === spec.quality,
  );
}

const SUFFIX_ALIASES: Record<string, string> = {
  o: "°",
  dim: "°",
  o7: "°7",
  dim7: "°7",
  ø7: "ø",
  m7b5: "ø",
  aug: "+",
  sus: "sus4",
  M7: "maj7",
};

function normalize(token: string, mode: Mode): string {
  const cleaned = token.replace(/♭/g, "b").replace(/♯/g, "#").replace(/[º˚]/g, "°");
  const match = /^([b#]*)([ivIV]+)(.*)$/.exec(cleaned);
  if (!match) return cleaned;
  let prefix = match[1] ?? "";
  const numeral = match[2] ?? "";
  let suffix = match[3] ?? "";
  suffix = SUFFIX_ALIASES[suffix] ?? suffix;
  const lower = numeral === numeral.toLowerCase();
  if (lower && (suffix === "m7" || suffix === "m6")) suffix = suffix.slice(1);
  // Accept the absolute spelling bIII, bVI, bVII in minor.
  if (mode === "minor" && prefix === "b" && ["III", "VI", "VII"].includes(numeral.toUpperCase())) {
    prefix = "";
  }
  return `${prefix}${numeral}${suffix}`;
}

export function splitFormula(text: string): string[] {
  return text.split(/[\s,;–—|-]+/).filter((token) => token.length > 0);
}

export interface FormulaResult {
  chords: ChordSpec[];
  errors: string[];
}

export function parseFormula(text: string, mode: Mode): FormulaResult {
  const table = new Map(allowedSpecs(mode).map((spec) => [romanNumeral(spec, mode), spec]));
  const tokens = splitFormula(text);
  const chords: ChordSpec[] = [];
  const errors: string[] = [];
  const modeName = mode === "major" ? "Dur" : "Moll";
  tokens.forEach((token, index) => {
    const spec = table.get(normalize(token, mode));
    if (spec) chords.push({ ...spec });
    else errors.push(`Stufe ${index + 1}: „${token}“ ist in ${modeName} nicht gültig.`);
  });
  if (tokens.length < MIN_CHORDS) errors.push(`Mindestens ${MIN_CHORDS} Akkorde angeben.`);
  if (tokens.length > MAX_CHORDS) errors.push(`Höchstens ${MAX_CHORDS} Akkorde sind möglich.`);
  return { chords, errors };
}

export function formatFormula(chords: readonly ChordSpec[], mode: Mode): string {
  return chords.map((chord) => romanNumeral(chord, mode)).join(", ");
}
