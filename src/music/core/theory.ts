/**
 * Instrument-neutral music theory: notes, intervals, scales, chords, keys.
 * Everything is rule-based and deterministic.
 */

export type Naming = "german" | "international";

/** App default: international B / Bb. German H / B remains available in the profile. */
export const DEFAULT_NAMING: Naming = "international";

export function resolveNaming(value: string | null | undefined): Naming {
  return value === "german" ? "german" : DEFAULT_NAMING;
}
export type Mode = "major" | "minor";

/** A spelled note: letter 0..6 = C D E F G A B, acc = number of sharps (+) or flats (-). */
export interface Note {
  letter: number;
  acc: number;
}

const LETTER_NAMES = ["C", "D", "E", "F", "G", "A", "B"] as const;
const LETTER_PCS = [0, 2, 4, 5, 7, 9, 11] as const;

export const mod = (n: number, m: number): number => ((n % m) + m) % m;

export function notePc(note: Note): number {
  return mod((LETTER_PCS[note.letter] ?? 0) + note.acc, 12);
}

function accidentalText(acc: number): string {
  return acc >= 0 ? "#".repeat(acc) : "b".repeat(-acc);
}

/** Parses an international note name such as "F#", "Bb" or "C". */
export function parseNote(text: string): Note | null {
  const match = /^([A-G])(#{1,2}|b{1,2})?$/.exec(text.trim());
  if (!match) return null;
  const letter = LETTER_NAMES.indexOf(match[1] as (typeof LETTER_NAMES)[number]);
  const accText = match[2] ?? "";
  const acc = accText.startsWith("#") ? accText.length : -accText.length;
  return { letter, acc };
}

export function mustParseNote(text: string): Note {
  const note = parseNote(text);
  if (!note) throw new Error(`Invalid note: ${text}`);
  return note;
}

/** German naming: B natural is H, B flat is B. International: B / Bb. */
export function formatNote(note: Note, naming: Naming = DEFAULT_NAMING): string {
  const letterName = LETTER_NAMES[note.letter] ?? "C";
  if (naming === "german" && note.letter === 6) {
    if (note.acc === -1) return "B";
    return `H${accidentalText(note.acc)}`;
  }
  return `${letterName}${accidentalText(note.acc)}`;
}

/** Stable storage id of a note (international naming). */
export const noteId = (note: Note): string => formatNote(note, "international");

// ---------------------------------------------------------------- intervals

const INTERVAL_TABLE = {
  "1": [1, 0],
  b2: [2, 1],
  "2": [2, 2],
  "#2": [2, 3],
  b3: [3, 3],
  "3": [3, 4],
  "4": [4, 5],
  "#4": [4, 6],
  b5: [5, 6],
  "5": [5, 7],
  "#5": [5, 8],
  b6: [6, 8],
  "6": [6, 9],
  bb7: [7, 9],
  b7: [7, 10],
  "7": [7, 11],
  "9": [9, 14],
  "11": [11, 17],
  "#11": [11, 18],
} as const;

export type IntervalName = keyof typeof INTERVAL_TABLE;
export const INTERVAL_NAMES = Object.keys(INTERVAL_TABLE) as IntervalName[];

export const INTERVAL_LABELS: Record<IntervalName, string> = {
  "1": "Prime",
  b2: "kl. Sekunde",
  "2": "gr. Sekunde",
  "#2": "überm. Sekunde",
  b3: "kl. Terz",
  "3": "gr. Terz",
  "4": "Quarte",
  "#4": "überm. Quarte",
  b5: "verm. Quinte",
  "5": "Quinte",
  "#5": "überm. Quinte",
  b6: "kl. Sexte",
  "6": "gr. Sexte",
  bb7: "verm. Septime",
  b7: "kl. Septime",
  "7": "gr. Septime",
  "9": "None",
  "11": "Undezime",
  "#11": "überm. Undezime",
};

export interface Interval {
  /** Diatonic number, 1-based (3 = a third, 9 = a ninth). */
  number: number;
  semitones: number;
}

export function interval(name: IntervalName): Interval {
  const [number, semitones] = INTERVAL_TABLE[name];
  return { number, semitones };
}

export function isIntervalName(value: unknown): value is IntervalName {
  return typeof value === "string" && value in INTERVAL_TABLE;
}

/** Default interval name for a semitone distance (0..11) above a root. */
const DEFAULT_INTERVALS: IntervalName[] = [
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

export function intervalFromSemitones(semitones: number): IntervalName {
  return DEFAULT_INTERVALS[mod(semitones, 12)] ?? "1";
}

/** Transposes a spelled note up by an interval, keeping the correct letter. */
export function transpose(note: Note, name: IntervalName): Note {
  const { number, semitones } = interval(name);
  const letter = mod(note.letter + number - 1, 7);
  const targetPc = mod(notePc(note) + semitones, 12);
  const natural = LETTER_PCS[letter] ?? 0;
  const acc = mod(targetPc - natural + 6, 12) - 6;
  return { letter, acc };
}

// ------------------------------------------------------------------- scales

export const SCALES = {
  major: { label: "Dur", family: "major", formula: ["1", "2", "3", "4", "5", "6", "7"] },
  naturalMinor: {
    label: "Moll",
    family: "minor",
    formula: ["1", "2", "b3", "4", "5", "b6", "b7"],
  },
  harmonicMinor: {
    label: "Harmonisch Moll",
    family: "minor",
    formula: ["1", "2", "b3", "4", "5", "b6", "7"],
  },
  majorPentatonic: { label: "Dur-Pentatonik", family: "major", formula: ["1", "2", "3", "5", "6"] },
  minorPentatonic: {
    label: "Moll-Pentatonik",
    family: "minor",
    formula: ["1", "b3", "4", "5", "b7"],
  },
  blues: { label: "Blues-Tonleiter", family: "minor", formula: ["1", "b3", "4", "b5", "5", "b7"] },
  dorian: { label: "Dorisch", family: "minor", formula: ["1", "2", "b3", "4", "5", "6", "b7"] },
  phrygian: { label: "Phrygisch", family: "minor", formula: ["1", "b2", "b3", "4", "5", "b6", "b7"] },
  lydian: { label: "Lydisch", family: "major", formula: ["1", "2", "3", "#4", "5", "6", "7"] },
  mixolydian: { label: "Mixolydisch", family: "major", formula: ["1", "2", "3", "4", "5", "6", "b7"] },
  locrian: { label: "Lokrisch", family: "minor", formula: ["1", "b2", "b3", "4", "b5", "b6", "b7"] },
  melodicMinor: {
    label: "Melodisch Moll",
    family: "minor",
    formula: ["1", "2", "b3", "4", "5", "6", "7"],
  },
} as const satisfies Record<
  string,
  { label: string; family: Mode; formula: readonly IntervalName[] }
>;

export type ScaleId = keyof typeof SCALES;
export const SCALE_IDS = Object.keys(SCALES) as ScaleId[];

/** Church modes and melodic minor stay hidden until the profile switch is on. */
export const SPECIAL_SCALE_IDS = [
  "dorian",
  "phrygian",
  "lydian",
  "mixolydian",
  "locrian",
  "melodicMinor",
] as const satisfies readonly ScaleId[];

const SPECIAL_SCALE_SET = new Set<string>(SPECIAL_SCALE_IDS);

export function isSpecialScale(id: ScaleId): boolean {
  return SPECIAL_SCALE_SET.has(id);
}

export function visibleScaleIds(showSpecial: boolean): ScaleId[] {
  return showSpecial ? SCALE_IDS : SCALE_IDS.filter((id) => !isSpecialScale(id));
}

export function isScaleId(value: unknown): value is ScaleId {
  return typeof value === "string" && value in SCALES;
}

export function scaleFormula(scale: ScaleId): readonly IntervalName[] {
  return SCALES[scale].formula;
}

export function scaleNotes(tonic: Note, scale: ScaleId): Note[] {
  return scaleFormula(scale).map((name) => transpose(tonic, name));
}

// --------------------------------------------------------------------- keys

const MAJOR_TONICS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as const;
const MINOR_TONICS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"] as const;

export interface Key {
  tonic: Note;
  mode: Mode;
}

/** The conventional spelling of the key on a pitch class (F# major, Eb minor, ...). */
export function keyFromPc(pc: number, mode: Mode): Key {
  const table = mode === "major" ? MAJOR_TONICS : MINOR_TONICS;
  return { tonic: mustParseNote(table[mod(pc, 12)] ?? "C"), mode };
}

/** All twelve keys of a mode, in chromatic order starting from C. */
export function allKeys(mode: Mode): Key[] {
  return Array.from({ length: 12 }, (_, pc) => keyFromPc(pc, mode));
}

/** Storage id: "F#" for F sharp major, "F#m" for F sharp minor. */
export function keyId(key: Key): string {
  return `${noteId(key.tonic)}${key.mode === "minor" ? "m" : ""}`;
}

export function parseKeyId(id: string | null | undefined): Key | null {
  if (!id) return null;
  const minor = id.endsWith("m");
  const note = parseNote(minor ? id.slice(0, -1) : id);
  if (!note) return null;
  return keyFromPc(notePc(note), minor ? "minor" : "major");
}

export function formatKey(key: Key, naming: Naming = DEFAULT_NAMING): string {
  return `${formatNote(key.tonic, naming)}-${key.mode === "major" ? "Dur" : "Moll"}`;
}

/** Same key type on another tonic pitch class. */
export function transposeKey(key: Key, semitones: number): Key {
  return keyFromPc(notePc(key.tonic) + semitones, key.mode);
}

// ------------------------------------------------------------------- chords

export const CHORD_QUALITIES = {
  maj: { suffix: "", label: "Dur", formula: ["1", "3", "5"] },
  "5": { suffix: "5", label: "Powerchord", formula: ["1", "5"] },
  m: { suffix: "m", label: "Moll", formula: ["1", "b3", "5"] },
  dim: { suffix: "dim", label: "Vermindert", formula: ["1", "b3", "b5"] },
  aug: { suffix: "aug", label: "Übermäßig", formula: ["1", "3", "#5"] },
  sus2: { suffix: "sus2", label: "Sus2", formula: ["1", "2", "5"] },
  sus4: { suffix: "sus4", label: "Sus4", formula: ["1", "4", "5"] },
  add9: { suffix: "add9", label: "Add9", formula: ["1", "3", "5", "9"] },
  "6": { suffix: "6", label: "Sexte", formula: ["1", "3", "5", "6"] },
  m6: { suffix: "m6", label: "Moll-Sexte", formula: ["1", "b3", "5", "6"] },
  "7": { suffix: "7", label: "Dominantsept", formula: ["1", "3", "5", "b7"] },
  maj7: { suffix: "maj7", label: "Große Septime", formula: ["1", "3", "5", "7"] },
  m7: { suffix: "m7", label: "Moll-Sept", formula: ["1", "b3", "5", "b7"] },
  m7b5: { suffix: "m7b5", label: "Halbvermindert", formula: ["1", "b3", "b5", "b7"] },
  dim7: { suffix: "dim7", label: "Vermindert-Sept", formula: ["1", "b3", "b5", "bb7"] },
  mMaj7: { suffix: "mMaj7", label: "Moll mit großer Septime", formula: ["1", "b3", "5", "7"] },
  "maj7#11": {
    suffix: "maj7#11",
    label: "Dur mit großer Septime und #11",
    formula: ["1", "3", "5", "7", "#11"],
  },
} as const satisfies Record<
  string,
  { suffix: string; label: string; formula: readonly IntervalName[] }
>;

export type ChordQuality = keyof typeof CHORD_QUALITIES;
export const CHORD_QUALITY_IDS = Object.keys(CHORD_QUALITIES) as ChordQuality[];

/** Chord colors that belong to the hidden modes. */
export const SPECIAL_CHORD_QUALITY_IDS = ["mMaj7", "maj7#11"] as const satisfies readonly ChordQuality[];

const SPECIAL_QUALITY_SET = new Set<string>(SPECIAL_CHORD_QUALITY_IDS);

export function isSpecialChordQuality(quality: ChordQuality): boolean {
  return SPECIAL_QUALITY_SET.has(quality);
}

export function visibleChordQualityIds(showSpecial: boolean): ChordQuality[] {
  return showSpecial
    ? CHORD_QUALITY_IDS
    : CHORD_QUALITY_IDS.filter((quality) => !isSpecialChordQuality(quality));
}

export function isChordQuality(value: unknown): value is ChordQuality {
  return typeof value === "string" && value in CHORD_QUALITIES;
}

export function chordFormula(quality: ChordQuality): readonly IntervalName[] {
  return CHORD_QUALITIES[quality].formula;
}

export function chordNotes(root: Note, quality: ChordQuality): Note[] {
  return chordFormula(quality).map((name) => transpose(root, name));
}

export function chordSymbol(
  root: Note,
  quality: ChordQuality,
  naming: Naming = DEFAULT_NAMING,
): string {
  return `${formatNote(root, naming)}${CHORD_QUALITIES[quality].suffix}`;
}

/** Function of a pitch class over a chord: the chord-tone name, or the plain interval. */
export function functionOverChord(root: Note, quality: ChordQuality, pc: number): IntervalName {
  const distance = mod(pc - notePc(root), 12);
  const tone = chordFormula(quality).find((name) => mod(interval(name).semitones, 12) === distance);
  return tone ?? intervalFromSemitones(distance);
}

export type ChordToneRole = "root" | "third" | "fifth" | "seventh";

/** The chord tone that plays a role in a chord; sus chords use their 2 or 4 as "third". */
export function chordToneByRole(quality: ChordQuality, role: ChordToneRole): IntervalName {
  const formula = chordFormula(quality);
  const byNumber = (numbers: number[]) =>
    formula.find((name) => numbers.includes(interval(name).number));
  if (role === "root") return "1";
  if (role === "fifth") return byNumber([5]) ?? "1";
  if (role === "seventh") {
    const seventh = byNumber([7, 6]);
    if (seventh) return seventh;
  }
  return byNumber([3]) ?? byNumber([4, 2]) ?? "1";
}

/** Pitch class of a chord-tone role, e.g. the third of Am is C. */
export function chordRolePc(root: Note, quality: ChordQuality, role: ChordToneRole): number {
  return mod(notePc(root) + interval(chordToneByRole(quality, role)).semitones, 12);
}

const ALIASES: Record<string, ChordQuality> = {
  "": "maj",
  maj: "maj",
  dur: "maj",
  "5": "5",
  power: "5",
  m: "m",
  min: "m",
  moll: "m",
  "-": "m",
  dim: "dim",
  "°": "dim",
  o: "dim",
  aug: "aug",
  "+": "aug",
  sus2: "sus2",
  sus4: "sus4",
  sus: "sus4",
  add9: "add9",
  "6": "6",
  m6: "m6",
  "7": "7",
  maj7: "maj7",
  j7: "maj7",
  "△": "maj7",
  "△7": "maj7",
  m7: "m7",
  min7: "m7",
  "-7": "m7",
  m7b5: "m7b5",
  ø: "m7b5",
  dim7: "dim7",
  "°7": "dim7",
  o7: "dim7",
  mmaj7: "mMaj7",
  "m(maj7)": "mMaj7",
  minmaj7: "mMaj7",
  "maj7#11": "maj7#11",
  "maj7#4": "maj7#11",
};

export interface ParsedChord {
  root: Note;
  quality: ChordQuality;
}

/**
 * Parses a chord symbol such as "F#m7", "Hm" or "Bbmaj7".
 * In German naming a plain "B" means B flat and "H" means B natural.
 */
export function parseChordSymbol(
  text: string,
  naming: Naming = DEFAULT_NAMING,
): ParsedChord | null {
  const cleaned = text.trim().replace(/\s+/g, "").split("/")[0] ?? "";
  const match = /^([A-Ha-h])(#|b)?(.*)$/.exec(cleaned);
  if (!match) return null;
  const letterText = (match[1] ?? "").toUpperCase();
  const accText = match[2] ?? "";
  let acc = accText === "#" ? 1 : accText === "b" ? -1 : 0;
  let letter: number;
  if (letterText === "H") {
    letter = 6;
  } else {
    letter = LETTER_NAMES.indexOf(letterText as (typeof LETTER_NAMES)[number]);
    if (letter === 6 && naming === "german" && acc === 0) acc = -1;
  }
  if (letter < 0) return null;
  const rawSuffix = match[3] ?? "";
  const suffix =
    rawSuffix === "M7"
      ? "maj7"
      : rawSuffix === "mMaj7" || rawSuffix === "mM7"
        ? "mmaj7"
        : rawSuffix.toLowerCase().replace(/[()]/g, "");
  const quality = ALIASES[suffix];
  if (!quality) return null;
  return { root: { letter, acc }, quality };
}
