/**
 * Theory-page formulas and fretboard markers. Visualizations stay derived from
 * the same scale, interval and chord formulas as the rest of the app.
 */
import {
  INTERVAL_LABELS,
  type ChordQuality,
  type IntervalName,
  type Key,
  type Mode,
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

export const THEORY_SPECIAL_CHORD_IDS = [
  "maj7",
  "m7",
  "7",
  "dim",
  "aug",
  "m7b5",
  "dim7",
  "add9",
] as const;
export const THEORY_CHORD_IDS = [
  "maj",
  "m",
  "sus2",
  "sus4",
  "power",
  ...THEORY_SPECIAL_CHORD_IDS,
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
  aug: { label: "Übermäßig", formula: ["1", "3", "#5"], quality: "aug" },
  m7b5: { label: "Halbvermindert", formula: ["1", "b3", "b5", "b7"], quality: "m7b5" },
  dim7: { label: "Vermindert-Sept", formula: ["1", "b3", "b5", "bb7"], quality: "dim7" },
  sus2: { label: "Sus2", formula: ["1", "2", "5"], quality: "sus2" },
  sus4: { label: "Sus4", formula: ["1", "4", "5"], quality: "sus4" },
  add9: { label: "Add9", formula: ["1", "3", "5", "9"], quality: "add9" },
  power: { label: "Powerchord", formula: ["1", "5"], quality: "5" },
};

export const CHURCH_MODE_IDS = [
  "dorian",
  "phrygian",
  "lydian",
  "mixolydian",
  "locrian",
] as const satisfies readonly ScaleId[];

export const SPECIAL_THEORY_SCALE_IDS = [
  "harmonicMinor",
  "majorPentatonic",
  "minorPentatonic",
  "blues",
  "melodicMinor",
] as const satisfies readonly ScaleId[];

export const THEORY_INTERVALS: readonly IntervalName[] = [
  "1",
  "b2",
  "2",
  "b3",
  "3",
  "4",
  "#4",
  "b5",
  "5",
  "b6",
  "6",
  "b7",
  "7",
];

export function semitoneLabel(semitones: number): string {
  return semitones === 1 ? "1 Halbton" : `${semitones} Halbtöne`;
}

export function intervalSemitoneHint(name: IntervalName): string {
  return semitoneLabel(interval(name).semitones);
}

export const INTERVAL_SEMITONES: { semitones: number; name: IntervalName; number: string }[] = [
  { semitones: 0, name: "1", number: "1" },
  { semitones: 1, name: "b2", number: "b2" },
  { semitones: 2, name: "2", number: "2" },
  { semitones: 3, name: "b3", number: "b3" },
  { semitones: 4, name: "3", number: "3" },
  { semitones: 5, name: "4", number: "4" },
  { semitones: 6, name: "#4", number: "#4" },
  { semitones: 6, name: "b5", number: "b5" },
  { semitones: 7, name: "5", number: "5" },
  { semitones: 8, name: "b6", number: "b6" },
  { semitones: 9, name: "6", number: "6" },
  { semitones: 10, name: "b7", number: "b7" },
  { semitones: 11, name: "7", number: "7" },
];

export function formulaHint(formula: readonly IntervalName[]): string {
  return `${formula.map((name) => interval(name).semitones).join(" – ")} Halbtöne`;
}

export function labelMarkersInSemitones(markers: FretMarker[], rootPc: number): FretMarker[] {
  return markers.map((marker) => ({
    ...marker,
    label: String(mod(pcAt(marker.string, marker.fret) - rootPc, 12)),
  }));
}

export const TRIAD_START_FRET = 5;
export const THEORY_DEFAULT_PC = 9;
export const THEORY_DEFAULT_MODE: Mode = "minor";

export type TriadQuality = "maj" | "m" | "dim" | "aug";

export function namedScaleSteps(tonic: Note, scale: ScaleId, naming: Naming) {
  const notes = scaleNotes(tonic, scale);
  const closed = [...notes, notes[0]!];
  const steps = notes.map((note, index) => {
    const next = closed[index + 1] ?? note;
    const semitones = mod(notePc(next) - notePc(note), 12) || 12;
    return {
      from: formatNote(note, naming),
      to: formatNote(next, naming),
      semitones,
      label: semitoneLabel(semitones),
    };
  });
  return {
    notes: notes.map((note) => formatNote(note, naming)),
    steps,
    pattern: steps.map((step) => step.label).join(" – "),
  };
}

function formulaPcs(
  root: Note,
  formula: readonly IntervalName[],
): { pc: number; name: IntervalName }[] {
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
          options.labels === "intervals" ? tone.name : formatNote(spellPc(pc, key), options.naming),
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
  return formulaMarkers(key, name === "1" ? ["1"] : ["1", name], {
    ...options,
    labels: "intervals",
  }).map((marker) => ({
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

export function scaleWindow(maxFret: number): [number, number] {
  return [0, Math.min(maxFret, 12)];
}

export function inWindow(markers: FretMarker[], low: number, high: number): FretMarker[] {
  return markers.filter((marker) => marker.fret >= low && marker.fret <= high);
}

function markerAt(
  string: number,
  fret: number,
  label: string,
  kind: FretMarker["kind"],
  extras?: { played?: boolean; target?: boolean },
): FretMarker {
  return {
    string,
    fret,
    midi: pitchAt(string, fret),
    label,
    kind,
    played: extras?.played ?? false,
    target: extras?.target ?? false,
  };
}

export function openAnchorMarkers(naming: Naming, maxFret: number): FretMarker[] {
  const markers: FretMarker[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (const fret of [0, 5, 12]) {
      if (fret > maxFret) continue;
      const pc = pcAt(string, fret);
      markers.push(
        markerAt(
          string,
          fret,
          formatNote(spellPc(pc, keyFromPc(pc, "major")), naming),
          fret === 0 ? "root" : "tone",
        ),
      );
    }
  }
  return markers;
}

export function fifthFretTable(
  naming: Naming,
): { string: string; open: string; fifth: string; twelfth: string }[] {
  return Array.from({ length: STRING_COUNT }, (_, string) => ({
    string: stringName(string, naming),
    open: formatNote(spellPc(pcAt(string, 0), keyFromPc(pcAt(string, 0), "major")), naming),
    fifth: formatNote(spellPc(pcAt(string, 5), keyFromPc(pcAt(string, 5), "major")), naming),
    twelfth: formatNote(spellPc(pcAt(string, 12), keyFromPc(pcAt(string, 12), "major")), naming),
  }));
}

/** Fifth from the low E and from the G string, so the G–B warp is visible. */
export function warpFifthMarkers(naming: Naming): FretMarker[] {
  const lowRootFret = 5;
  const gRootFret = 5;
  return [
    markerAt(
      0,
      lowRootFret,
      formatNote(spellPc(pcAt(0, lowRootFret), keyFromPc(pcAt(0, lowRootFret), "minor")), naming),
      "root",
    ),
    markerAt(1, 7, "7", "tone", { target: true }),
    markerAt(
      3,
      gRootFret,
      formatNote(spellPc(pcAt(3, gRootFret), keyFromPc(pcAt(3, gRootFret), "major")), naming),
      "root",
    ),
    markerAt(4, 8, "7", "tone", { target: true }),
  ];
}

export function octaveShapeMarkers(naming: Naming): FretMarker[] {
  return [
    markerAt(0, 5, formatNote(spellPc(pcAt(0, 5), keyFromPc(pcAt(0, 5), "minor")), naming), "root"),
    markerAt(2, 7, "12", "tone", { target: true }),
    markerAt(3, 5, formatNote(spellPc(pcAt(3, 5), keyFromPc(pcAt(3, 5), "major")), naming), "root"),
    markerAt(5, 8, "12", "tone", { target: true }),
  ];
}

export interface StringTriad {
  string: number;
  stringLabel: string;
  root: Note;
  rootName: string;
  quality: TriadQuality;
  chordName: string;
  tones: { string: number; fret: number; note: string; interval: IntervalName }[];
  markers: FretMarker[];
}

function fretsForPc(string: number, pc: number, maxFret: number): number[] {
  const frets: number[] = [];
  for (let fret = 0; fret <= maxFret; fret++) {
    if (pcAt(string, fret) === pc) frets.push(fret);
  }
  return frets;
}

/** Closed voicing: smallest fret span, then closest to the start fret. */
function closedTriadFrets(
  rootString: number,
  startFret: number,
  tones: { pc: number; name: IntervalName }[],
  maxFret: number,
): { string: number; fret: number; tone: { pc: number; name: IntervalName } }[] | null {
  const strings = triadStrings(rootString).filter((string) => string !== rootString);
  const remaining = tones.filter((tone) => tone.name !== "1");
  if (strings.length !== 2 || remaining.length !== 2) return null;
  const orders = [remaining, [remaining[1]!, remaining[0]!]];
  let best: {
    score: number;
    placed: { string: number; fret: number; tone: { pc: number; name: IntervalName } }[];
  } | null = null;
  for (const order of orders) {
    const left = fretsForPc(strings[0]!, order[0]!.pc, maxFret);
    const right = fretsForPc(strings[1]!, order[1]!.pc, maxFret);
    for (const fretA of left) {
      for (const fretB of right) {
        const frets = [startFret, fretA, fretB];
        const span = Math.max(...frets) - Math.min(...frets);
        const distance = frets.reduce((sum, fret) => sum + Math.abs(fret - startFret), 0);
        const score = span * 100 + distance;
        if (best && score >= best.score) continue;
        best = {
          score,
          placed: [
            { string: strings[0]!, fret: fretA, tone: order[0]! },
            { string: strings[1]!, fret: fretB, tone: order[1]! },
          ],
        };
      }
    }
  }
  return best?.placed ?? null;
}

function triadStrings(rootString: number): number[] {
  if (rootString <= 3) return [rootString, rootString + 1, rootString + 2];
  return [3, 4, 5];
}

function triadSuffix(quality: TriadQuality): string {
  if (quality === "m") return "m";
  if (quality === "dim") return "dim";
  if (quality === "aug") return "aug";
  return "";
}

function triadMode(quality: TriadQuality): Mode {
  return quality === "m" || quality === "dim" ? "minor" : "major";
}

/** Closed triad with the root on `rootString` at fret 5. */
export function triadFromString(
  rootString: number,
  quality: TriadQuality,
  options: { naming: Naming; maxFret: number; startFret?: number },
): StringTriad | null {
  const startFret = options.startFret ?? TRIAD_START_FRET;
  if (startFret > options.maxFret) return null;
  const rootPc = pcAt(rootString, startFret);
  const key = keyFromPc(rootPc, triadMode(quality));
  const formula = THEORY_CHORDS[quality].formula;
  const tones = formulaPcs(key.tonic, formula);
  const placed: StringTriad["tones"] = [
    {
      string: rootString,
      fret: startFret,
      note: formatNote(key.tonic, options.naming),
      interval: "1",
    },
  ];
  const closed = closedTriadFrets(rootString, startFret, tones, options.maxFret);
  if (!closed) return null;
  for (const entry of closed) {
    placed.push({
      string: entry.string,
      fret: entry.fret,
      note: formatNote(spellPc(entry.tone.pc, key), options.naming),
      interval: entry.tone.name,
    });
  }

  if (placed.length < 3) return null;
  const markers: FretMarker[] = placed.map((tone) =>
    markerAt(
      tone.string,
      tone.fret,
      String(interval(tone.interval).semitones),
      tone.interval === "1" ? "root" : "tone",
      {
        played: true,
      },
    ),
  );
  return {
    string: rootString,
    stringLabel: stringName(rootString, options.naming),
    root: key.tonic,
    rootName: formatNote(key.tonic, options.naming),
    quality,
    chordName: `${formatNote(key.tonic, options.naming)}${triadSuffix(quality)}`,
    tones: placed,
    markers,
  };
}

export function triadsFromEachString(
  quality: TriadQuality,
  options: { naming: Naming; maxFret: number },
): StringTriad[] {
  return Array.from({ length: STRING_COUNT }, (_, string) =>
    triadFromString(string, quality, options),
  ).filter((entry): entry is StringTriad => entry !== null);
}

const MAJOR_ROMAN = ["I", "ii", "iii", "IV", "V", "vi", "vii°"] as const;
const MINOR_ROMAN = ["i", "ii°", "III", "iv", "v", "VI", "VII"] as const;
const MAJOR_QUALITIES: TriadQuality[] = ["maj", "m", "m", "maj", "maj", "m", "dim"];
const MINOR_QUALITIES: TriadQuality[] = ["m", "dim", "maj", "m", "m", "maj", "maj"];

export function diatonicTriads(
  key: Key,
  naming: Naming,
): { roman: string; chord: string; notes: string }[] {
  const scale: ScaleId = key.mode === "major" ? "major" : "naturalMinor";
  const notes = scaleNotes(key.tonic, scale);
  const romans = key.mode === "major" ? MAJOR_ROMAN : MINOR_ROMAN;
  const qualities = key.mode === "major" ? MAJOR_QUALITIES : MINOR_QUALITIES;
  return notes.map((root, index) => {
    const quality = qualities[index] ?? "maj";
    const third = notes[(index + 2) % 7]!;
    const fifth = notes[(index + 4) % 7]!;
    return {
      roman: romans[index] ?? String(index + 1),
      chord: `${formatNote(root, naming)}${triadSuffix(quality)}`,
      notes: [root, third, fifth].map((note) => formatNote(note, naming)).join(" "),
    };
  });
}

export function pentatonicFor(mode: Mode): ScaleId {
  return mode === "major" ? "majorPentatonic" : "minorPentatonic";
}

export function firstRootFret(pc: number, maxFret: number): number {
  for (let fret = 0; fret <= maxFret; fret++) {
    if (pcAt(0, fret) === pc) return fret;
  }
  return 0;
}

export function lageWindowAround(fret: number, maxFret: number): [number, number] {
  const low = Math.max(0, Math.min(fret, Math.max(0, maxFret - 4)));
  return [low, Math.min(maxFret, low + 4)];
}

export function practiceHref(area: "skala" | "akkorde" | "akkordfolge"): string {
  if (area === "skala") return "/?bereich=skala";
  if (area === "akkorde") return "/?bereich=akkorde";
  return "/";
}
