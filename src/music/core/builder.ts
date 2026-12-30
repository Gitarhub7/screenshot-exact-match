/**
 * Shared lick, solo and chord builder: events, validation and edits.
 * Tab, fretboard and audio stay derived from the stored degrees.
 */
import type { ChordContent, LickContent, LickEvent } from "./content";
import { lickNoteCount } from "./content";
import { METERS, type Articulation, type Meter } from "./progression";
import {
  CHORD_QUALITIES,
  INTERVAL_NAMES,
  SCALES,
  type ChordQuality,
  type IntervalName,
  type Key,
  type Mode,
  type ScaleId,
  chordFormula,
  interval,
  intervalFromSemitones,
  keyFromPc,
  mod,
  notePc,
  parseKeyId,
} from "./theory";
import { pcAt, pitchAt } from "../guitar/fretboard";
import { voicingFromFrets } from "../guitar/voicings";

export const BUILDER_TECHNIQUES = [
  "bend",
  "slide",
  "hammer",
  "pull",
  "vibrato",
] as const satisfies readonly Articulation[];

export const TECHNIQUE_LABELS: Record<(typeof BUILDER_TECHNIQUES)[number], string> = {
  bend: "Bending",
  slide: "Slide",
  hammer: "Hammer-on",
  pull: "Pull-off",
  vibrato: "Vibrato",
};

export const DURATION_OPTIONS = [
  { value: 1, label: "Viertel" },
  { value: 0.5, label: "Achtel" },
  { value: 0.25, label: "Sechzehntel" },
  { value: 2, label: "Halbe" },
  { value: 4, label: "Ganze" },
] as const;

export function lickBars(content: LickContent): number {
  if (content.bars && content.bars > 0) return content.bars;
  const meter = content.meter ?? "4/4";
  return Math.max(1, Math.ceil(content.beats / METERS[meter].beatsPerBar));
}

export function lickMeter(content: LickContent): Meter {
  return content.meter ?? "4/4";
}

export function lickBeats(content: LickContent): number {
  return lickBars(content) * METERS[lickMeter(content)].beatsPerBar;
}

export function originalKeyOf(content: { originalKey?: string; mode: Mode }): Key {
  return parseKeyId(content.originalKey) ?? keyFromPc(content.mode === "major" ? 0 : 9, content.mode);
}

export function nextEventStart(events: readonly LickEvent[]): number {
  return events.reduce((end, event) => Math.max(end, event.start + event.duration), 0);
}

export function degreeFromMidi(
  midi: number,
  key: Key,
): { degree: IntervalName; octave: number } {
  const tonicPc = notePc(key.tonic);
  const semitones = midi - (48 + tonicPc);
  const octave = Math.floor(semitones / 12);
  const degree = intervalFromSemitones(mod(midi - tonicPc, 12));
  return { degree, octave };
}

export function addNoteFromFret(
  content: LickContent,
  key: Key,
  place: { string: number; fret: number },
  duration: number,
  articulation?: Articulation,
): LickContent {
  const midi = pitchAt(place.string, place.fret);
  const { degree, octave } = degreeFromMidi(midi, key);
  const start = nextEventStart(content.events);
  const event: LickEvent = {
    start,
    duration,
    degree,
    octave,
    string: place.string,
    fret: place.fret,
  };
  if (articulation) event.articulation = articulation;
  return { ...content, events: [...content.events, event], beats: Math.max(content.beats, start + duration) };
}

export function addRest(content: LickContent, duration: number): LickContent {
  const start = nextEventStart(content.events);
  return {
    ...content,
    events: [...content.events, { start, duration }],
    beats: Math.max(content.beats, start + duration),
  };
}

export function removeLastEvent(content: LickContent): LickContent {
  return { ...content, events: content.events.slice(0, -1) };
}

export function markTarget(content: LickContent, index: number): LickContent {
  return {
    ...content,
    events: content.events.map((event, i) => {
      const next = { ...event };
      if (i === index && event.degree) next.target = true;
      else delete next.target;
      return next;
    }),
  };
}

export function emptyLickContent(type: "lick" | "solo"): LickContent {
  const bars = type === "solo" ? 4 : 1;
  return {
    mode: "minor",
    scale: "minorPentatonic",
    beats: bars * 4,
    bars,
    meter: "4/4",
    bpmMin: 60,
    bpmMax: 100,
    originalKey: "Am",
    transposable: true,
    targetTone: "1",
    position: 5,
    maxFret: 15,
    guitarType: "western",
    techniques: [],
    events: [{ start: 0, duration: 1, degree: "1", octave: 0, target: true }],
  };
}

export function emptyChordContent(): ChordContent {
  return {
    mode: "major",
    quality: "maj",
    root: "1",
    originalKey: "C",
    transposable: true,
    position: 0,
    maxFret: 15,
    guitarType: "western",
    techniques: [],
    allowInversion: false,
    frets: [null, 3, 2, 0, 1, 0],
  };
}

export function validateLick(content: LickContent, options?: { maxFret?: number }): string[] {
  const issues: string[] = [];
  const beats = lickBeats(content);
  const scale = SCALES[content.scale];
  if (!scale) issues.push("Unbekannte Tonleiter.");
  else if (scale.family !== content.mode) {
    issues.push("Die Tonleiter passt nicht zum Modus.");
  }
  if (content.events.length === 0) issues.push("Mindestens ein Event ist nötig.");
  const sounding = content.events.filter((event) => event.degree);
  if (sounding.length === 0) issues.push("Mindestens ein Ton ist nötig.");
  let cursor = 0;
  const ordered = [...content.events].sort((a, b) => a.start - b.start);
  for (const [index, event] of ordered.entries()) {
    if (event.duration <= 0) issues.push(`Event ${index + 1}: Die Dauer muss größer als 0 sein.`);
    if (event.start + event.duration > beats + 1e-6) {
      issues.push(`Event ${index + 1} ragt über die Taktlänge hinaus.`);
    }
    if (event.start + 1e-6 < cursor) issues.push(`Event ${index + 1} überlappt das vorherige Event.`);
    cursor = Math.max(cursor, event.start + event.duration);
    if (event.degree && !(INTERVAL_NAMES as string[]).includes(event.degree)) {
      issues.push(`Event ${index + 1}: unbekannter Ton.`);
    }
    if (event.degree && scale && !(scale.formula as readonly string[]).includes(event.degree)) {
      issues.push(`Event ${index + 1}: ${event.degree} liegt nicht in der gewählten Tonleiter.`);
    }
    const maxFret = options?.maxFret ?? content.maxFret ?? 24;
    if (event.fret !== undefined && (event.fret < 0 || event.fret > maxFret)) {
      issues.push(`Event ${index + 1}: Bund ${event.fret} liegt über dem Maximalbund ${maxFret}.`);
    }
  }
  if (content.targetTone) {
    const last = [...sounding].at(-1);
    if (last?.degree && last.degree !== content.targetTone && !last.target) {
      issues.push(`Der letzte Ton soll auf dem Zielton ${content.targetTone} landen.`);
    }
  }
  if (content.bpmMin !== undefined && content.bpmMax !== undefined && content.bpmMin > content.bpmMax) {
    issues.push("Das minimale Tempo darf nicht über dem maximalen Tempo liegen.");
  }
  return issues;
}

export interface ChordCheck {
  ok: boolean;
  issues: string[];
  sounding: number;
  fingers: number;
  span: number;
  bassIsRoot: boolean;
  missing: IntervalName[];
}

export function validateChordShape(
  content: ChordContent,
  key: Key,
  maxFret = content.maxFret ?? 15,
): ChordCheck {
  const issues: string[] = [];
  const voicing = voicingFromFrets(content.frets);
  if (!voicing) {
    return {
      ok: false,
      issues: ["Mindestens eine Saite muss klingen."],
      sounding: 0,
      fingers: 0,
      span: 0,
      bassIsRoot: false,
      missing: [...chordFormula(content.quality)],
    };
  }
  const rootPc = mod(notePc(key.tonic) + interval(content.root).semitones, 12);
  const formula = chordFormula(content.quality);
  const required = formula.length <= 3 ? [...formula] : formula.filter((name) => name !== "5");
  const pcs = new Set<number>();
  content.frets.forEach((fret, string) => {
    if (fret === null) return;
    if (fret > maxFret) issues.push(`Saite ${string + 1}: Bund ${fret} liegt über dem Maximalbund.`);
    pcs.add(pcAt(string, fret));
  });
  const chordPcs = formula.map((name) => mod(rootPc + interval(name).semitones, 12));
  for (const pc of pcs) {
    if (!chordPcs.includes(pc)) issues.push("Ein gegriffener Ton gehört nicht zum Akkord.");
  }
  const missing = required.filter(
    (name) => !pcs.has(mod(rootPc + interval(name).semitones, 12)),
  );
  if (missing.length > 0) {
    issues.push(`Es fehlen Akkordtöne: ${missing.join(", ")}.`);
  }
  const span = voicing.highFret - voicing.lowFret;
  if (span > 4) issues.push("Die Griffspanne ist größer als vier Bünde.");
  if (voicing.fingers > 4) issues.push("Der Griff braucht mehr als vier Finger.");
  const bassIsRoot = voicing.bassPc === rootPc;
  if (!content.allowInversion && !bassIsRoot) {
    issues.push("Der Bass soll der Grundton sein, außer Umkehrungen sind erlaubt.");
  }
  if (voicing.strings < 3) issues.push("Mindestens drei Saiten sollen klingen.");
  return {
    ok: issues.length === 0,
    issues,
    sounding: voicing.strings,
    fingers: voicing.fingers,
    span,
    bassIsRoot,
    missing,
  };
}

export function toggleChordFret(
  frets: (number | null)[],
  string: number,
  fret: number,
): (number | null)[] {
  return frets.map((current, index) => {
    if (index !== string) return current;
    return current === fret ? null : fret;
  });
}

export function chordRootKey(content: ChordContent, key: Key): Key {
  return keyFromPc(notePc(key.tonic) + interval(content.root).semitones, content.mode);
}

export function hasFixedMelody(content: LickContent | null): boolean {
  return Boolean(content && lickNoteCount(content) >= 2);
}

export function qualityLabel(quality: ChordQuality): string {
  return CHORD_QUALITIES[quality].label;
}

export function scaleDegreeChoices(scale: ScaleId): IntervalName[] {
  return [...SCALES[scale].formula];
}
