/**
 * Instrument-neutral progression logic: templates stored as scale degrees,
 * the three variants and the abstract musical events they produce.
 * Tabs, fretboard and audio are all derived from these events.
 */
import {
  type ChordQuality,
  type ChordToneRole,
  type IntervalName,
  type Key,
  type Mode,
  type Naming,
  type Note,
  SCALES,
  chordNotes,
  chordSymbol,
  formatNote,
  chordToneByRole,
  CHORD_QUALITIES,
  interval,
  intervalFromSemitones,
  keyFromPc,
  mod,
  notePc,
  parseChordSymbol,
  transpose,
} from "./theory";

export type Variant = "basis" | "aufgepeppt" | "profi";
export const VARIANTS: { id: Variant; label: string; hint: string }[] = [
  { id: "basis", label: "Basis", hint: "Die Akkorde pur – sicher und klar." },
  { id: "aufgepeppt", label: "Aufgepeppt", hint: "Add9, Sus, Septakkorde und Bass-Durchgänge." },
  { id: "profi", label: "Profi", hint: "Andere Lage, kompakte Voicings und ein Übergangs-Lick." },
];

export type Meter = "4/4" | "3/4" | "6/8";

/** Beats are quarter notes. tempoUnit is the length of the counted pulse in beats. */
export const METERS: Record<
  Meter,
  { beatsPerBar: number; clicks: number[]; accents: number[]; tempoUnit: number }
> = {
  "4/4": { beatsPerBar: 4, clicks: [0, 1, 2, 3], accents: [0], tempoUnit: 1 },
  "3/4": { beatsPerBar: 3, clicks: [0, 1, 2], accents: [0], tempoUnit: 1 },
  "6/8": { beatsPerBar: 3, clicks: [0, 0.5, 1, 1.5, 2, 2.5], accents: [0, 1.5], tempoUnit: 1.5 },
};
export const METER_IDS = Object.keys(METERS) as Meter[];

export function secondsPerBeat(bpm: number, meter: Meter): number {
  return 60 / bpm / METERS[meter].tempoUnit;
}

export const MIN_BPM = 40;
export const MAX_BPM = 220;
export const clampBpm = (bpm: number): number =>
  Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));

/** Allowed durations of one chord in an own sequence, in quarter-note beats. */
export const OWN_CHORD_BEATS = [4, 3, 2, 1, 0.5] as const;
export type OwnChordBeats = (typeof OWN_CHORD_BEATS)[number];
export const DEFAULT_OWN_BEATS: OwnChordBeats = 4;
export const DEFAULT_OWN_POSITION = 0;

export function isOwnChordBeats(value: unknown): value is OwnChordBeats {
  return typeof value === "number" && (OWN_CHORD_BEATS as readonly number[]).includes(value);
}

/** A chord stored as a scale degree: root relative to the key tonic. */
export interface ChordSpec {
  root: IntervalName;
  quality: ChordQuality;
  /** Own sequence: duration in quarter-note beats. */
  beats?: OwnChordBeats;
  /** Own sequence: hand position, 0 is open. */
  position?: number;
  /** Own sequence: exact saved grip, low E first. */
  frets?: (number | null)[];
  /** Own sequence: free recognition label. Absent on catalog chords and older saves. */
  typeLabel?: string;
}

export interface ProgressionContent {
  mode: Mode;
  /** One chord per bar (or per two bars, see barsPerChord). */
  chords: ChordSpec[];
  /** Custom sequence with its own durations, Lage and grips. */
  own?: boolean;
  /** Key the own sequence was written in. */
  originalKey?: string;
  /** Meter the own sequence was written in. */
  meter?: Meter;
}

export function isOwnProgression(content: ProgressionContent | null | undefined): boolean {
  return content?.own === true;
}

export function ownChordBeats(spec: ChordSpec): number {
  return isOwnChordBeats(spec.beats) ? spec.beats : DEFAULT_OWN_BEATS;
}

/** Total quarter-note length of an own sequence. */
export function ownSequenceBeats(content: ProgressionContent): number {
  return content.chords.reduce((sum, spec) => sum + ownChordBeats(spec), 0);
}

/** Bar count of an own sequence in the given meter. */
export function ownSequenceBars(content: ProgressionContent, meter: Meter): number {
  return Math.max(1, Math.ceil(ownSequenceBeats(content) / METERS[meter].beatsPerBar - 1e-9));
}

export function defaultOwnBeatsForMeter(meter: Meter): OwnChordBeats {
  return meter === "4/4" ? 4 : 3;
}

export const ARTICULATIONS = [
  "bend",
  "slide",
  "hammer",
  "pull",
  "vibrato",
  "tapping",
  "palmMute",
  "ghost",
  "staccato",
  "letRing",
  "trill",
  "preBend",
  "release",
  "harmonic",
] as const;
export type Articulation = (typeof ARTICULATIONS)[number];
export const ARTICULATION_LABELS: Record<Articulation, { sign: string; label: string }> = {
  bend: { sign: "b", label: "Bend" },
  slide: { sign: "/", label: "Slide" },
  hammer: { sign: "h", label: "Hammer" },
  pull: { sign: "p", label: "Pull" },
  vibrato: { sign: "~", label: "Vibrato" },
  tapping: { sign: "t", label: "Tapping" },
  palmMute: { sign: "m", label: "PalmMute" },
  ghost: { sign: "x", label: "Ghost" },
  staccato: { sign: ".", label: "Staccato" },
  letRing: { sign: "l", label: "LetRing" },
  trill: { sign: "tr", label: "Triller" },
  preBend: { sign: "^", label: "PreBend" },
  release: { sign: "r", label: "Release" },
  harmonic: { sign: "◇", label: "Harmonic" },
};

export function isArticulation(value: unknown): value is Articulation {
  return typeof value === "string" && (ARTICULATIONS as readonly string[]).includes(value);
}

/** A stretch of time during which one chord sounds. */
export interface Segment {
  index: number;
  chordIndex: number;
  chord: ChordSpec;
  start: number;
  duration: number;
}

/** The single source of truth for tab, rhythm, fretboard and audio. */
export interface AbstractEvent {
  id: number;
  kind: "chord" | "note" | "rest";
  /** Start in beats from the beginning of the loop. */
  start: number;
  /** Duration in beats. */
  duration: number;
  /** Index of the segment (current chord) this event sounds over. */
  segment: number;
  /** Scale degree relative to the key tonic (notes only). */
  degree?: IntervalName;
  /** Octave offset of the degree relative to the reference tonic. */
  octave?: number;
  role?: "bass" | "melody";
  articulation?: Articulation;
  bendSemitones?: number;
  /** True when this note is the target note of a chord change. */
  target?: boolean;
}

export interface ResolvedChord {
  root: Note;
  quality: ChordQuality;
  notes: Note[];
}

export function resolveChord(key: Key, spec: ChordSpec): ResolvedChord {
  const root = transpose(key.tonic, spec.root);
  return { root, quality: spec.quality, notes: chordNotes(root, spec.quality) };
}

/** Root plus a free type label, or the standard symbol when no custom label is stored. */
export function chordDisplayName(
  root: Note,
  quality: ChordQuality,
  naming: Naming,
  typeLabel?: string,
): string {
  if (typeLabel === undefined) return chordSymbol(root, quality, naming);
  const rootName = formatNote(root, naming);
  const trimmed = typeLabel.trim();
  return trimmed.length > 0 ? `${rootName} ${trimmed}` : rootName;
}

export function chordSpecSymbol(key: Key, spec: ChordSpec, naming: Naming = "international"): string {
  return chordDisplayName(transpose(key.tonic, spec.root), spec.quality, naming, spec.typeLabel);
}

/** Catalog names keep a simplified realized quality; custom labels stay unchanged. */
export function realizedChordSymbol(
  spec: ChordSpec,
  resolved: { root: Note; quality: ChordQuality },
  naming: Naming = "international",
): string {
  return chordDisplayName(resolved.root, resolved.quality, naming, spec.typeLabel);
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

/** Roman numeral relative to the mode: in minor, bVI is written VI. */
export function romanNumeral(spec: ChordSpec, mode: Mode): string {
  const { number, semitones } = interval(spec.root);
  const reference = SCALES[mode === "major" ? "major" : "naturalMinor"].formula;
  const base = reference.find((name) => interval(name).number === number);
  const diff = semitones - (base ? interval(base).semitones : semitones);
  const prefix = diff < 0 ? "b".repeat(-diff) : "#".repeat(diff);
  const formula = CHORD_QUALITIES[spec.quality].formula as readonly IntervalName[];
  const minorish = formula.includes("b3");
  const numeral = ROMAN[mod(number - 1, 7)] ?? "I";
  const suffixByQuality: Record<ChordQuality, string> = {
    maj: "",
    "5": "5",
    m: "",
    dim: "°",
    aug: "+",
    sus2: "sus2",
    sus4: "sus4",
    add9: "add9",
    "6": "6",
    m6: "6",
    "7": "7",
    maj7: "maj7",
    m7: "7",
    m7b5: "ø",
    dim7: "°7",
    mMaj7: "mMaj7",
    "maj7#11": "maj7#11",
  };
  return `${prefix}${minorish ? numeral.toLowerCase() : numeral}${suffixByQuality[spec.quality]}`;
}

// ----------------------------------------------------------- variant rules

type Spiced = ChordQuality | { split: [ChordQuality, ChordQuality] };

/** Rule-based "tasteful" substitution for a plain triad, by harmonic function. */
function spiceQuality(
  spec: ChordSpec,
  mode: Mode,
  previous: ChordSpec | undefined,
  next: ChordSpec | undefined,
  allowSplit: boolean,
): Spiced {
  if (spec.quality !== "maj" && spec.quality !== "m") return spec.quality;
  if (mode === "major") {
    if (spec.quality === "maj") {
      if (spec.root === "1") return "add9";
      if (spec.root === "4") return "maj7";
      if (spec.root === "5") {
        if (previous?.root === "2" && next?.root === "1") return "7";
        return allowSplit ? { split: ["sus4", "maj"] } : "sus4";
      }
      return "maj";
    }
    return "m7";
  }
  if (spec.quality === "m") return "m7";
  if (spec.root === "b6") return "maj7";
  if (spec.root === "b3") return "add9";
  if (spec.root === "b7") return allowSplit ? { split: ["sus4", "maj"] } : "add9";
  if (spec.root === "5") return "7";
  return "maj";
}

type Hit = readonly [start: number, duration: number];

const STRUMS: Record<Variant, Record<Meter, Hit[]>> = {
  basis: {
    "4/4": [[0, 1], [1, 1], [2, 1], [3, 1]],
    "3/4": [[0, 1], [1, 1], [2, 1]],
    "6/8": [[0, 1.5], [1.5, 1.5]],
  },
  aufgepeppt: {
    "4/4": [[0, 1], [1, 0.5], [1.5, 1], [2.5, 0.5], [3, 0.5]],
    "3/4": [[0, 1], [1, 0.5], [1.5, 0.5], [2, 0.5]],
    "6/8": [[0, 1], [1, 0.5], [1.5, 1]],
  },
  profi: {
    "4/4": [[0, 1.5], [1.5, 1], [2.5, 0.5]],
    "3/4": [[0, 1], [1, 1]],
    "6/8": [[0, 1.5], [1.5, 1]],
  },
};

export interface PlanOptions {
  variant: Variant;
  meter: Meter;
  /** 1 or 2 bars per chord: the loop length. */
  barsPerChord: number;
  /** User changes: chord index -> quality. */
  overrides?: Record<number, ChordQuality>;
  /** User changes: chord index -> root scale degree. */
  rootOverrides?: Record<number, IntervalName>;
}

export interface ProgressionPlan {
  mode: Mode;
  meter: Meter;
  variant: Variant;
  segments: Segment[];
  events: AbstractEvent[];
  totalBeats: number;
  bars: number;
}

const keyScalePcs = (mode: Mode): number[] =>
  SCALES[mode === "major" ? "major" : "naturalMinor"].formula.map((n) => interval(n).semitones);

const pentatonicPcs = (mode: Mode): number[] =>
  SCALES[mode === "major" ? "majorPentatonic" : "minorPentatonic"].formula.map(
    (n) => interval(n).semitones,
  );

/** A diatonic (or chromatic) bass passing tone that leads into the next root. */
function passingBassPc(current: ChordSpec, next: ChordSpec, mode: Mode): number {
  const scale = keyScalePcs(mode);
  const from = mod(interval(current.root).semitones, 12);
  const to = mod(interval(next.root).semitones, 12);
  const up = mod(to - from, 12);
  const direction = up !== 0 && up <= 6 ? -1 : 1;
  const half = mod(to + direction, 12);
  const whole = mod(to + 2 * direction, 12);
  const diatonic = scale.includes(half) ? half : whole;
  return diatonic === from ? half : diatonic;
}

/** Semitones above the tonic of the chord tone the next chord change aims at. */
export function targetSemitones(
  segments: Segment[],
  segmentIndex: number,
  role: ChordToneRole = "third",
): number {
  const current = segments[segmentIndex];
  if (!current) return 0;
  let next = current;
  for (let step = 1; step <= segments.length; step++) {
    const candidate = segments[mod(segmentIndex + step, segments.length)];
    if (candidate && candidate.chordIndex !== current.chordIndex) {
      next = candidate;
      break;
    }
  }
  const tone = chordToneByRole(next.chord.quality, role);
  return mod(interval(next.chord.root).semitones + interval(tone).semitones, 12);
}

export function buildPlan(content: ProgressionContent, options: PlanOptions): ProgressionPlan {
  const { variant, meter } = options;
  const barsPerChord = options.barsPerChord === 2 ? 2 : 1;
  const overrides = options.overrides ?? {};
  const rootOverrides = options.rootOverrides ?? {};
  const beatsPerBar = METERS[meter].beatsPerBar;
  const chordBeats = barsPerChord * beatsPerBar;
  const chords = content.chords.map((spec, chordIndex) => ({
    root: rootOverrides[chordIndex] ?? spec.root,
    quality: spec.quality,
  }));

  // 1. Segments: which chord sounds when.
  const segments: Segment[] = [];
  const pushSegment = (chordIndex: number, chord: ChordSpec, start: number, duration: number) => {
    segments.push({ index: segments.length, chordIndex, chord, start, duration });
  };
  const own = content.own === true;
  const ownStarts: number[] = [];
  if (own) {
    let cursor = 0;
    content.chords.forEach((spec, chordIndex) => {
      const duration = ownChordBeats(spec);
      ownStarts.push(cursor);
      pushSegment(
        chordIndex,
        {
          ...spec,
          root: rootOverrides[chordIndex] ?? spec.root,
          quality: overrides[chordIndex] ?? spec.quality,
        },
        cursor,
        duration,
      );
      cursor += duration;
    });
  } else chords.forEach((spec, chordIndex) => {
    const start = chordIndex * chordBeats;
    const override = overrides[chordIndex];
    if (override) {
      pushSegment(chordIndex, { root: spec.root, quality: override }, start, chordBeats);
      return;
    }
    if (variant === "basis") {
      pushSegment(chordIndex, spec, start, chordBeats);
      return;
    }
    const previous = chords[mod(chordIndex - 1, chords.length)];
    const next = chords[mod(chordIndex + 1, chords.length)];
    const spiced = spiceQuality(spec, content.mode, previous, next, variant === "aufgepeppt");
    if (typeof spiced === "string") {
      pushSegment(chordIndex, { root: spec.root, quality: spiced }, start, chordBeats);
      return;
    }
    const splitAt = barsPerChord === 2 ? beatsPerBar : meter === "6/8" ? 1.5 : 2;
    pushSegment(chordIndex, { root: spec.root, quality: spiced.split[0] }, start, splitAt);
    pushSegment(
      chordIndex,
      { root: spec.root, quality: spiced.split[1] },
      start + splitAt,
      chordBeats - splitAt,
    );
  });

  const segmentAt = (beat: number): Segment => {
    const found = segments.find((s) => beat >= s.start - 1e-9 && beat < s.start + s.duration - 1e-9);
    return found ?? (segments[segments.length - 1] as Segment);
  };

  // 2. Events.
  const events: AbstractEvent[] = [];
  const nextId = () => events.length;
  const pushStrum = (start: number, duration: number) => {
    const segment = segmentAt(start);
    const end = Math.min(start + duration, segment.start + segment.duration);
    events.push({ id: nextId(), kind: "chord", start, duration: end - start, segment: segment.index });
  };

  const totalBars = own ? ownSequenceBars(content, meter) : chords.length * barsPerChord;
  if (own) {
    content.chords.forEach((spec, chordIndex) => {
      const start = ownStarts[chordIndex] ?? 0;
      const duration = ownChordBeats(spec);
      const step = duration < 1 ? duration : 1;
      for (let offset = 0; offset < duration - 1e-9; offset += step) {
        pushStrum(start + offset, Math.min(step, duration - offset));
      }
    });
    events.sort((a, b) => a.start - b.start || a.id - b.id);
    return {
      mode: content.mode,
      meter,
      variant: "basis",
      segments,
      events,
      totalBeats: totalBars * beatsPerBar,
      bars: totalBars,
    };
  }
  chords.forEach((spec, chordIndex) => {
    for (let bar = 0; bar < barsPerChord; bar++) {
      const barStart = (chordIndex * barsPerChord + bar) * beatsPerBar;
      const lastBarOfChord = bar === barsPerChord - 1;
      const lastBarOfLoop = lastBarOfChord && chordIndex === chords.length - 1;
      const hits = STRUMS[variant][meter];

      if (variant === "profi" && lastBarOfLoop) {
        // Melodic transition that lands on the third of the first chord.
        const noteCount = beatsPerBar === 4 ? 4 : 3;
        const fillStart = beatsPerBar - noteCount * 0.5;
        for (const [start, duration] of hits) {
          if (start >= fillStart) continue;
          pushStrum(barStart + start, Math.min(duration, fillStart - start));
        }
        const target = targetSemitones(segments, segments.length - 1, "third");
        const pentatonic = pentatonicPcs(content.mode);
        const approach: number[] = [];
        for (let below = target - 1; approach.length < noteCount - 1; below--) {
          if (pentatonic.includes(mod(below, 12))) approach.unshift(below);
        }
        [...approach, target].forEach((semitones, i) => {
          const isTarget = i === noteCount - 1;
          const event: AbstractEvent = {
            id: nextId(),
            kind: "note",
            start: barStart + fillStart + i * 0.5,
            duration: 0.5,
            segment: segmentAt(barStart + fillStart + i * 0.5).index,
            degree: intervalFromSemitones(semitones),
            octave: Math.floor(semitones / 12),
            role: "melody",
          };
          if (isTarget) {
            event.target = true;
            event.articulation = "vibrato";
          } else if (i === 1) {
            event.articulation = "hammer";
          }
          events.push(event);
        });
        continue;
      }

      for (const [start, duration] of hits) pushStrum(barStart + start, duration);

      if (variant === "aufgepeppt") {
        const at = barStart + beatsPerBar - 0.5;
        const next = chords[mod(chordIndex + 1, chords.length)];
        if (lastBarOfChord && next && next.root !== spec.root) {
          events.push({
            id: nextId(),
            kind: "note",
            start: at,
            duration: 0.5,
            segment: segmentAt(at).index,
            degree: intervalFromSemitones(passingBassPc(spec, next, content.mode)),
            octave: 0,
            role: "bass",
          });
        } else {
          pushStrum(at, 0.5);
        }
      }
      if (variant === "profi") {
        const lastHit = hits[hits.length - 1];
        const restStart = lastHit ? lastHit[0] + lastHit[1] : 0;
        if (restStart < beatsPerBar) {
          events.push({
            id: nextId(),
            kind: "rest",
            start: barStart + restStart,
            duration: beatsPerBar - restStart,
            segment: segmentAt(barStart + restStart).index,
          });
        }
      }
    }
  });

  events.sort((a, b) => a.start - b.start || a.id - b.id);
  return {
    mode: content.mode,
    meter,
    variant,
    segments,
    events,
    totalBeats: totalBars * beatsPerBar,
    bars: totalBars,
  };
}

// ------------------------------------------------------ own progressions

export interface CustomProgression {
  content: ProgressionContent;
  key: Key;
}

/**
 * Turns chord symbols ("C G Am F") into a degree-based progression,
 * so it transposes like a template. The first chord defines the key.
 */
export function progressionFromSymbols(
  text: string,
  naming: Naming = "international",
): { ok: true; value: CustomProgression } | { ok: false; error: string } {
  const tokens = text
    .split(/[\s,;|–-]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length < 2) return { ok: false, error: "Gib mindestens zwei Akkorde ein, z. B. C G Am F." };
  if (tokens.length > 12) return { ok: false, error: "Maximal zwölf Akkorde pro Folge." };
  const parsed = [];
  for (const token of tokens) {
    const chord = parseChordSymbol(token, naming);
    if (!chord) return { ok: false, error: `„${token}“ kenne ich nicht als Akkordsymbol.` };
    parsed.push(chord);
  }
  const first = parsed[0];
  if (!first) return { ok: false, error: "Gib mindestens zwei Akkorde ein." };
  const formula = CHORD_QUALITIES[first.quality].formula as readonly IntervalName[];
  const mode: Mode = formula.includes("b3") ? "minor" : "major";
  const key = keyFromPc(notePc(first.root), mode);
  const tonicPc = notePc(key.tonic);
  const chords: ChordSpec[] = parsed.map((chord) => ({
    root: intervalFromSemitones(notePc(chord.root) - tonicPc),
    quality: chord.quality,
  }));
  return { ok: true, value: { content: { mode, chords }, key } };
}

/** "C G Am F"-style text of a degree-based progression in a key. */
export function progressionSymbols(content: ProgressionContent, key: Key, naming: Naming): string {
  return content.chords.map((spec) => chordSpecSymbol(key, spec, naming)).join(" – ");
}
