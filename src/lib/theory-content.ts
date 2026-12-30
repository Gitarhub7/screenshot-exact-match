/**
 * Theory-page copy and fretboard markers. Visualizations stay derived from the
 * same scale, interval and chord formulas as the rest of the app.
 */
import {
  INTERVAL_LABELS,
  type ChordQuality,
  type IntervalName,
  type Key,
  type Naming,
  type Note,
  type ScaleId,
  chordFormula,
  chordNotes,
  formatNote,
  interval,
  keyFromPc,
  mod,
  notePc,
  scaleNotes,
  transpose,
} from "@/music/core/theory";
import { STRING_COUNT, pcAt, pitchAt, stringName } from "@/music/guitar/fretboard";
import { spellPc } from "@/music/guitar/realize";
import type { FretMarker } from "@/music/guitar/tab";

export const THEORY_CHORD_IDS = [
  "maj",
  "m",
  "maj7",
  "m7",
  "7",
  "dim",
  "sus2",
  "sus4",
  "power",
] as const;

export type TheoryChordId = (typeof THEORY_CHORD_IDS)[number];

export const THEORY_CHORDS: Record<
  TheoryChordId,
  { label: string; formula: readonly IntervalName[]; quality?: ChordQuality }
> = {
  maj: { label: "Dur", formula: ["1", "3", "5"], quality: "maj" },
  m: { label: "Moll", formula: ["1", "b3", "5"], quality: "m" },
  maj7: { label: "maj7", formula: ["1", "3", "5", "7"], quality: "maj7" },
  m7: { label: "m7", formula: ["1", "b3", "5", "b7"], quality: "m7" },
  "7": { label: "Dominantsept", formula: ["1", "3", "5", "b7"], quality: "7" },
  dim: { label: "Vermindert", formula: ["1", "b3", "b5"], quality: "dim" },
  sus2: { label: "Sus2", formula: ["1", "2", "5"], quality: "sus2" },
  sus4: { label: "Sus4", formula: ["1", "4", "5"], quality: "sus4" },
  power: { label: "Powerchord", formula: ["1", "5"] },
};

export const CHURCH_MODE_IDS = [
  "dorian",
  "phrygian",
  "lydian",
  "mixolydian",
  "locrian",
] as const satisfies readonly ScaleId[];

export const THEORY_INTERVALS: readonly IntervalName[] = [
  "1",
  "b2",
  "2",
  "b3",
  "3",
  "4",
  "b5",
  "5",
  "b6",
  "6",
  "b7",
  "7",
];

export const TRIAD_START_FRET = 5;

export function stepLabel(semitones: number): string {
  if (semitones === 1) return "Halbton";
  if (semitones === 2) return "Ganzton";
  if (semitones === 3) return "Anderthalbton";
  return `${semitones} Halbtöne`;
}

export function scaleSteps(tonic: Note, scale: ScaleId): {
  notes: string[];
  steps: { from: string; to: string; semitones: number; label: string }[];
} {
  const notes = scaleNotes(tonic, scale);
  const closed = [...notes, transpose(tonic, "1")];
  return {
    notes: notes.map((note) => formatNote(note)),
    steps: notes.map((note, index) => {
      const next = closed[index + 1] ?? note;
      const semitones = mod(notePc(next) - notePc(note), 12) || 12;
      return {
        from: formatNote(note),
        to: formatNote(next),
        semitones,
        label: stepLabel(semitones),
      };
    }),
  };
}

export function namedScaleSteps(tonic: Note, scale: ScaleId, naming: Naming) {
  const built = scaleSteps(tonic, scale);
  const notes = scaleNotes(tonic, scale);
  const closed = [...notes, notes[0]!];
  return {
    notes: notes.map((note) => formatNote(note, naming)),
    steps: notes.map((note, index) => {
      const next = closed[index + 1] ?? note;
      const semitones = mod(notePc(next) - notePc(note), 12) || 12;
      return {
        from: formatNote(note, naming),
        to: formatNote(next, naming),
        semitones,
        label: stepLabel(semitones),
      };
    }),
    pattern: built.steps.map((step) => step.label).join(" – "),
  };
}

function formulaPcs(root: Note, formula: readonly IntervalName[]): { pc: number; name: IntervalName }[] {
  return formula.map((name) => ({
    pc: mod(notePc(root) + interval(name).semitones, 12),
    name,
  }));
}

export function formulaMarkers(
  key: Key,
  formula: readonly IntervalName[],
  options: { naming: Naming; maxFret: number; labels?: "notes" | "intervals" },
): FretMarker[] {
  const tones = formulaPcs(key.tonic, formula);
  const markers: FretMarker[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (let fret = 0; fret <= options.maxFret; fret++) {
      const pc = pcAt(string, fret);
      const tone = tones.find((entry) => entry.pc === pc);
      if (!tone) continue;
      markers.push({
        string,
        fret,
        midi: pitchAt(string, fret),
        label:
          options.labels === "intervals"
            ? tone.name
            : formatNote(spellPc(pc, key), options.naming),
        kind: tone.name === "1" ? "root" : "tone",
        played: false,
        target: false,
      });
    }
  }
  return markers;
}

export function intervalMarkers(
  key: Key,
  name: IntervalName,
  options: { naming: Naming; maxFret: number },
): FretMarker[] {
  return formulaMarkers(key, ["1", name], { ...options, labels: "intervals" }).map((marker) => ({
    ...marker,
    kind: marker.kind === "root" ? "root" : "tone",
    target: marker.label !== "1",
  }));
}

export function chordToneList(
  root: Note,
  chord: TheoryChordId,
  naming: Naming,
): { note: string; interval: IntervalName; label: string }[] {
  const spec = THEORY_CHORDS[chord];
  if (spec.quality) {
    return chordNotes(root, spec.quality).map((note, index) => {
      const name = chordFormula(spec.quality!)[index] ?? "1";
      return { note: formatNote(note, naming), interval: name, label: INTERVAL_LABELS[name] };
    });
  }
  return spec.formula.map((name) => ({
    note: formatNote(transpose(root, name), naming),
    interval: name,
    label: INTERVAL_LABELS[name],
  }));
}

export interface StringTriad {
  string: number;
  stringLabel: string;
  root: Note;
  rootName: string;
  quality: "maj" | "m";
  chordName: string;
  tones: { string: number; fret: number; note: string; interval: IntervalName }[];
  markers: FretMarker[];
}

function nearestFret(string: number, pc: number, around: number, maxFret: number): number | null {
  let best: number | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let fret = 0; fret <= maxFret; fret++) {
    if (pcAt(string, fret) !== pc) continue;
    const distance = Math.abs(fret - around);
    if (distance < bestDistance) {
      best = fret;
      bestDistance = distance;
    }
  }
  return best;
}

function triadStrings(rootString: number): number[] {
  if (rootString <= 3) return [rootString, rootString + 1, rootString + 2];
  if (rootString === 4) return [3, 4, 5];
  return [3, 4, 5];
}

/** Closed major or minor triad with the root on `rootString` at fret 5. */
export function triadFromString(
  rootString: number,
  quality: "maj" | "m",
  options: { naming: Naming; maxFret: number; startFret?: number },
): StringTriad | null {
  const startFret = options.startFret ?? TRIAD_START_FRET;
  if (startFret > options.maxFret) return null;
  const rootPc = pcAt(rootString, startFret);
  const key = keyFromPc(rootPc, quality === "maj" ? "major" : "minor");
  const formula = THEORY_CHORDS[quality].formula;
  const tones = formulaPcs(key.tonic, formula);
  const strings = triadStrings(rootString);
  const placed: StringTriad["tones"] = [];
  const used = new Set<number>();

  const rootTone = tones[0]!;
  placed.push({
    string: rootString,
    fret: startFret,
    note: formatNote(key.tonic, options.naming),
    interval: "1",
  });
  used.add(rootPc);

  for (const string of strings) {
    if (string === rootString) continue;
    const remaining = tones.filter((tone) => !used.has(tone.pc));
    let chosen: { fret: number; tone: (typeof tones)[number] } | null = null;
    for (const tone of remaining) {
      const fret = nearestFret(string, tone.pc, startFret, options.maxFret);
      if (fret === null) continue;
      if (!chosen || Math.abs(fret - startFret) < Math.abs(chosen.fret - startFret)) {
        chosen = { fret, tone };
      }
    }
    if (!chosen) return null;
    used.add(chosen.tone.pc);
    placed.push({
      string,
      fret: chosen.fret,
      note: formatNote(spellPc(chosen.tone.pc, key), options.naming),
      interval: chosen.tone.name,
    });
  }

  if (placed.length < 3) return null;
  const markers: FretMarker[] = placed.map((tone) => ({
    string: tone.string,
    fret: tone.fret,
    midi: pitchAt(tone.string, tone.fret),
    label: tone.interval,
    kind: tone.interval === "1" ? "root" : "tone",
    played: true,
    target: false,
  }));
  const suffix = quality === "m" ? "m" : "";
  return {
    string: rootString,
    stringLabel: stringName(rootString, options.naming),
    root: key.tonic,
    rootName: formatNote(key.tonic, options.naming),
    quality,
    chordName: `${formatNote(key.tonic, options.naming)}${suffix}`,
    tones: placed,
    markers,
  };
}

export function triadsFromEachString(
  quality: "maj" | "m",
  options: { naming: Naming; maxFret: number },
): StringTriad[] {
  return Array.from({ length: STRING_COUNT }, (_, string) =>
    triadFromString(string, quality, options),
  ).filter((entry): entry is StringTriad => entry !== null);
}

export function scaleWindow(maxFret: number): [number, number] {
  return [0, Math.min(maxFret, 12)];
}
