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

export const PRIMARY_TECHNIQUES = [
  "pull",
  "hammer",
  "slide",
  "bend",
  "vibrato",
] as const satisfies readonly Articulation[];

export const RARE_TECHNIQUES = [
  "tapping",
  "palmMute",
  "ghost",
  "staccato",
  "letRing",
  "trill",
  "preBend",
  "release",
  "harmonic",
] as const satisfies readonly Articulation[];

export const BUILDER_TECHNIQUES = [...PRIMARY_TECHNIQUES, ...RARE_TECHNIQUES] as const;

export const TECHNIQUE_LABELS: Record<(typeof BUILDER_TECHNIQUES)[number], string> = {
  pull: "Pull",
  hammer: "Hammer",
  slide: "Slide",
  bend: "Bend",
  vibrato: "Vibrato",
  tapping: "Tapping",
  palmMute: "PalmMute",
  ghost: "Ghost",
  staccato: "Staccato",
  letRing: "LetRing",
  trill: "Triller",
  preBend: "PreBend",
  release: "Release",
  harmonic: "Harmonic",
};

/** Techniques that connect a start tone to a later target tone. */
export const LINKED_TECHNIQUES = ["pull", "hammer", "slide", "trill"] as const satisfies readonly Articulation[];

/** Bend and pre-bend stay on the start tone; the next tap is the target pitch. */
export const BEND_TECHNIQUES = ["bend", "preBend"] as const satisfies readonly Articulation[];

/** These techniques sit on the last sounding tone. */
export const LAST_TONE_TECHNIQUES = [
  "vibrato",
  "tapping",
  "palmMute",
  "ghost",
  "staccato",
  "letRing",
  "release",
  "harmonic",
] as const satisfies readonly Articulation[];

export function isLinkedTechnique(value: Articulation): boolean {
  return (LINKED_TECHNIQUES as readonly string[]).includes(value);
}

export function isBendTechnique(value: Articulation): value is (typeof BEND_TECHNIQUES)[number] {
  return (BEND_TECHNIQUES as readonly string[]).includes(value);
}

export function isLastToneTechnique(value: Articulation): boolean {
  return (LAST_TONE_TECHNIQUES as readonly string[]).includes(value);
}

export function lastSoundingIndex(events: readonly LickEvent[]): number {
  for (let index = events.length - 1; index >= 0; index--) {
    if (events[index]?.degree) return index;
  }
  return -1;
}

export function applyLastToneTechnique(content: LickContent, articulation: Articulation): LickContent {
  const index = lastSoundingIndex(content.events);
  if (index < 0) return content;
  return {
    ...content,
    events: content.events.map((event, eventIndex) =>
      eventIndex === index ? { ...event, articulation } : event,
    ),
  };
}

export function applyBendToLast(
  content: LickContent,
  place: { string: number; fret: number },
  articulation: "bend" | "preBend",
): LickContent {
  const index = lastSoundingIndex(content.events);
  const last = index >= 0 ? content.events[index] : undefined;
  if (!last || last.string === undefined || last.fret === undefined) return content;
  if (last.string !== place.string || place.fret === last.fret) return content;
  const bendSemitones = Math.abs(place.fret - last.fret);
  return {
    ...content,
    events: content.events.map((event, eventIndex) =>
      eventIndex === index ? { ...event, articulation, bendSemitones } : event,
    ),
  };
}

export const DURATION_OPTIONS = [
  { value: 1, label: "Viertel" },
  { value: 0.5, label: "Achtel" },
  { value: 0.25, label: "Sechzehntel" },
  { value: 2, label: "Halbe" },
  { value: 4, label: "Ganze" },
] as const;

export function lickMeter(content: LickContent): Meter {
  return content.meter ?? "4/4";
}

/** Technical ceiling well above usual solo lengths. */
export const MELODY_BAR_MAX = 64;
export const MELODY_REPEAT_MAX = 16;

export function melodyBarMessage(): string {
  return `Bitte eine Taktzahl zwischen 1 und ${MELODY_BAR_MAX} eingeben.`;
}

export function parseMelodyBars(raw: string): { ok: true; bars: number } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return { ok: false, message: melodyBarMessage() };
  const bars = Number(trimmed);
  if (!Number.isInteger(bars) || bars < 1 || bars > MELODY_BAR_MAX) {
    return { ok: false, message: melodyBarMessage() };
  }
  return { ok: true, bars };
}

export function parseMelodyRepeats(
  raw: string,
): { ok: true; repeats: number } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, message: `Bitte eine Wiederholung zwischen 1 und ${MELODY_REPEAT_MAX} eingeben.` };
  }
  const repeats = Number(trimmed);
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > MELODY_REPEAT_MAX) {
    return { ok: false, message: `Bitte eine Wiederholung zwischen 1 und ${MELODY_REPEAT_MAX} eingeben.` };
  }
  return { ok: true, repeats };
}

/** Sounding length in quarter-note beats, at least the stored form. */
export function lickDurationBeats(content: LickContent): number {
  return Math.max(content.beats, nextEventStart(content.events));
}

function barsFromBeats(beats: number, beatsPerBar: number): number {
  return Math.max(1, Math.ceil(beats / beatsPerBar - 1e-9));
}

/** Chosen form length, never shorter than the written notes and rests. */
export function lickBars(content: LickContent): number {
  const beatsPerBar = METERS[lickMeter(content)].beatsPerBar;
  const musicalBeats = lickDurationBeats(content);
  const fromDuration = barsFromBeats(musicalBeats, beatsPerBar);
  const stored = content.bars && content.bars >= 1 ? content.bars : fromDuration;
  if (stored > fromDuration && musicalBeats + 1e-9 >= stored * beatsPerBar) {
    return Math.min(MELODY_BAR_MAX, stored);
  }
  return Math.min(MELODY_BAR_MAX, fromDuration);
}

export function lickBeats(content: LickContent): number {
  return lickBars(content) * METERS[lickMeter(content)].beatsPerBar;
}

/**
 * Keeps the chosen form length and grows it when notes or rests run past the end.
 * Beats stay the unpadded musical length, at least the chosen bars.
 */
export function syncLickTiming(content: LickContent): LickContent {
  const meter = lickMeter(content);
  const beatsPerBar = METERS[meter].beatsPerBar;
  const eventEnd = nextEventStart(content.events);
  const requestedBars =
    content.bars && content.bars >= 1 ? Math.min(MELODY_BAR_MAX, Math.round(content.bars)) : 0;
  const musicalBeats = Math.max(content.beats, eventEnd, beatsPerBar);
  const neededBars = barsFromBeats(Math.max(musicalBeats, eventEnd), beatsPerBar);
  const paddedForm =
    requestedBars > neededBars && musicalBeats + 1e-9 >= requestedBars * beatsPerBar;
  const bars = Math.min(MELODY_BAR_MAX, paddedForm ? requestedBars : neededBars);
  const beats = paddedForm ? Math.max(musicalBeats, requestedBars * beatsPerBar) : musicalBeats;
  return { ...content, meter, bars, beats: Math.max(beats, eventEnd) };
}

/** Sets the form length. Content past the chosen bars grows the count instead of being cut. */
export function setLickBars(content: LickContent, bars: number): LickContent {
  const meter = lickMeter(content);
  const beatsPerBar = METERS[meter].beatsPerBar;
  const eventEnd = nextEventStart(content.events);
  const neededBars = barsFromBeats(Math.max(eventEnd, beatsPerBar), beatsPerBar);
  const nextBars = Math.min(MELODY_BAR_MAX, Math.max(1, Math.round(bars), neededBars));
  return {
    ...content,
    meter,
    bars: nextBars,
    beats: Math.max(eventEnd, nextBars * beatsPerBar),
  };
}

/** Meter change keeps the musical beat length and recomputes the bar count. */
export function changeLickMeter(content: LickContent, meter: Meter): LickContent {
  const previousMeter = lickMeter(content);
  const previousBeatsPerBar = METERS[previousMeter].beatsPerBar;
  const formBeats = Math.max(
    content.beats,
    nextEventStart(content.events),
    (content.bars && content.bars >= 1 ? content.bars : 1) * previousBeatsPerBar,
    previousBeatsPerBar,
  );
  const beatsPerBar = METERS[meter].beatsPerBar;
  const bars = Math.min(MELODY_BAR_MAX, barsFromBeats(formBeats, beatsPerBar));
  return { ...content, meter, bars, beats: formBeats };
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
  return syncLickTiming({
    ...content,
    events: [...content.events, event],
    beats: Math.max(content.beats, start + duration),
  });
}

export function addRest(content: LickContent, duration: number): LickContent {
  const start = nextEventStart(content.events);
  return syncLickTiming({
    ...content,
    events: [...content.events, { start, duration }],
    beats: Math.max(content.beats, start + duration),
  });
}

export function removeLastEvent(content: LickContent): LickContent {
  return syncLickTiming({ ...content, events: content.events.slice(0, -1) });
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

export function emptyLickContent(type: "lick" | "solo" | "riff"): LickContent {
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
  options?: { matchFormula?: boolean },
): ChordCheck {
  const matchFormula = options?.matchFormula !== false;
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
      missing: matchFormula ? [...chordFormula(content.quality)] : [],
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
  const missing = matchFormula
    ? required.filter((name) => !pcs.has(mod(rootPc + interval(name).semitones, 12)))
    : [];
  if (matchFormula) {
    const chordPcs = formula.map((name) => mod(rootPc + interval(name).semitones, 12));
    for (const pc of pcs) {
      if (!chordPcs.includes(pc)) issues.push("Ein gegriffener Ton gehört nicht zum Akkord.");
    }
    if (missing.length > 0) {
      issues.push(`Es fehlen Akkordtöne: ${missing.join(", ")}.`);
    }
  }
  const span = voicing.highFret - voicing.lowFret;
  if (span > 4) issues.push("Die Griffspanne ist größer als vier Bünde.");
  if (voicing.fingers > 4) issues.push("Der Griff braucht mehr als vier Finger.");
  const bassIsRoot = voicing.bassPc === rootPc;
  if (matchFormula && !content.allowInversion && !bassIsRoot) {
    issues.push("Der Bass soll der Grundton sein, außer Umkehrungen sind erlaubt.");
  }
  const minStrings = matchFormula ? (formula.length <= 2 ? 2 : 3) : 2;
  if (voicing.strings < minStrings) {
    issues.push(
      minStrings === 2 ? "Mindestens zwei Saiten sollen klingen." : "Mindestens drei Saiten sollen klingen.",
    );
  }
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
