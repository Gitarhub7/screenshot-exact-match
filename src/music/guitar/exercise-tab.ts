/**
 * Builds a playable Übungstab from the current key, scale, progression and Lage.
 * Notes stay inside the hand position; strings change so the same pitch is not
 * always on one fret. Finding exercises return null so the tab cannot leak the answer.
 */
import type { LickContent } from "../core/content";
import { hasFixedMelody } from "../core/builder";
import {
  type ChordToneRole,
  type Key,
  type ScaleId,
  SCALES,
  chordRolePc,
  chordToneByRole,
  functionOverChord,
  interval,
  mod,
  notePc,
} from "../core/theory";
import { STRING_COUNT, pcAt, pitchAt, positionWindow } from "./fretboard";
import {
  type GuitarSetup,
  type PlayedNote,
  type RealizedPiece,
  type RealizedSegment,
  realizeLick,
  realizeTonicShell,
  spellPc,
} from "./realize";

export interface PracticeExerciseSpec {
  kind: string;
  title?: string;
  content?: {
    tone?: string | undefined;
    maxNotes?: number | undefined;
    scale?: ScaleId | undefined;
    bars?: number | undefined;
    minBars?: number | undefined;
    direction?: "up" | "down" | undefined;
    semitones?: number | undefined;
  };
}

export const FINDING_TAB_KINDS = new Set(["strings", "random", "intervals", "chord_builder"]);

interface Place {
  string: number;
  fret: number;
  midi: number;
}

interface PhraseNote {
  pc: number;
  start: number;
  duration: number;
  segment: number;
  target?: boolean;
}

export function findingHidesPracticeTab(kind: string | null | undefined): boolean {
  return Boolean(kind && FINDING_TAB_KINDS.has(kind));
}

function windowFor(setup: GuitarSetup, wholeNeck: boolean): [number, number] {
  return wholeNeck ? [0, setup.maxFret] : positionWindow(setup.position, setup.maxFret);
}

function placesForPc(
  pc: number,
  setup: GuitarSetup,
  wholeNeck: boolean,
): Place[] {
  const wanted = mod(pc, 12);
  for (let widen = 0; widen <= setup.maxFret; widen++) {
    const [rawLow, rawHigh] = windowFor(setup, wholeNeck);
    const low = Math.max(0, rawLow - widen);
    const high = Math.min(setup.maxFret, rawHigh + widen);
    const places: Place[] = [];
    for (let string = 0; string < STRING_COUNT; string++) {
      for (let fret = low; fret <= high; fret++) {
        if (pcAt(string, fret) !== wanted) continue;
        places.push({ string, fret, midi: pitchAt(string, fret) });
      }
    }
    if (places.length > 0) return places;
  }
  return [];
}

function pickPlace(
  candidates: Place[],
  previous: Place | null,
  salt: number,
): Place | null {
  if (candidates.length === 0) return null;
  const preferredString = mod(salt, STRING_COUNT);
  let best: Place | null = null;
  let bestCost = Infinity;
  for (const place of candidates) {
    let cost = Math.abs(place.string - preferredString);
    if (previous) {
      const stringJump = Math.abs(place.string - previous.string);
      const fretJump = Math.abs(place.fret - previous.fret);
      cost += stringJump * 2 + fretJump;
      if (stringJump > 3) cost += 12;
      if (fretJump > 4) cost += 8;
      if (place.string === previous.string && place.fret === previous.fret) cost += 10;
      else if (place.string === previous.string) cost += 3;
    }
    if (cost < bestCost) {
      best = place;
      bestCost = cost;
    }
  }
  return best;
}

function melodyNote(
  place: Place,
  eventId: number,
  start: number,
  duration: number,
  key: Key,
  segment: RealizedSegment,
  isTarget: boolean,
): PlayedNote {
  return {
    eventId,
    start,
    duration,
    string: place.string,
    fret: place.fret,
    midi: place.midi,
    note: spellPc(place.midi, key, segment.resolved),
    func: functionOverChord(segment.resolved.root, segment.resolved.quality, place.midi),
    role: "melody",
    segment: segment.index,
    isTarget,
  };
}

function realizePhrase(
  backing: RealizedPiece,
  phrase: PhraseNote[],
  setup: GuitarSetup,
  wholeNeck: boolean,
): RealizedPiece | null {
  if (phrase.length === 0) return null;
  const notes: PlayedNote[] = [];
  let previous: Place | null = null;
  phrase.forEach((item, index) => {
    const segment = backing.segments[item.segment] ?? backing.segments[0];
    if (!segment) return;
    const place = pickPlace(placesForPc(item.pc, setup, wholeNeck), previous, index + item.segment);
    if (!place) return;
    notes.push(
      melodyNote(place, index, item.start, item.duration, backing.key, segment, item.target === true),
    );
    previous = place;
  });
  if (notes.length === 0) return null;
  return { ...backing, notes, rests: [] };
}

function rolePc(segment: RealizedSegment, role: ChordToneRole): number {
  return chordRolePc(segment.resolved.root, segment.resolved.quality, role);
}

function chordTonePcs(segment: RealizedSegment): number[] {
  const roles: ChordToneRole[] = ["root", "third", "fifth", "seventh"];
  const pcs: number[] = [];
  for (const role of roles) {
    const name = chordToneByRole(segment.resolved.quality, role);
    if (role === "seventh" && interval(name).number !== 7 && interval(name).number !== 6) continue;
    const pc = rolePc(segment, role);
    if (!pcs.includes(pc)) pcs.push(pc);
  }
  return pcs;
}

function scalePcs(key: Key, scale: ScaleId): number[] {
  const tonic = notePc(key.tonic);
  return SCALES[scale].formula.map((name) => mod(tonic + interval(name).semitones, 12));
}

function defaultScale(key: Key, scale?: ScaleId): ScaleId {
  if (scale) return scale;
  return key.mode === "minor" ? "minorPentatonic" : "majorPentatonic";
}

function beatLength(segment: RealizedSegment, count: number): number {
  return Math.max(0.5, segment.duration / Math.max(1, count));
}

function targetPhrase(backing: RealizedPiece, role: ChordToneRole): PhraseNote[] {
  return backing.segments.map((segment) => ({
    pc: rolePc(segment, role),
    start: segment.start,
    duration: Math.min(1, segment.duration),
    segment: segment.index,
    target: true,
  }));
}

function oneTonePhrase(backing: RealizedPiece): PhraseNote[] {
  return backing.segments.map((segment, index) => {
    const tones = chordTonePcs(segment);
    return {
      pc: tones[index % tones.length] ?? rolePc(segment, "root"),
      start: segment.start,
      duration: segment.duration,
      segment: segment.index,
      target: true,
    };
  });
}

function twoTonePhrase(backing: RealizedPiece): PhraseNote[] {
  const pairs: [ChordToneRole, ChordToneRole][] = [
    ["root", "third"],
    ["third", "fifth"],
    ["fifth", "root"],
    ["root", "fifth"],
    ["third", "root"],
    ["fifth", "third"],
  ];
  const phrase: PhraseNote[] = [];
  backing.segments.forEach((segment, index) => {
    const pair = pairs[index % pairs.length] ?? ["root", "third"];
    const duration = beatLength(segment, 2);
    phrase.push({
      pc: rolePc(segment, pair[0]),
      start: segment.start,
      duration,
      segment: segment.index,
    });
    phrase.push({
      pc: rolePc(segment, pair[1]),
      start: segment.start + duration,
      duration,
      segment: segment.index,
      target: true,
    });
  });
  return phrase;
}

function threeTonePhrase(backing: RealizedPiece, key: Key, scale: ScaleId): PhraseNote[] {
  const pcs = scalePcs(key, scale);
  const phrase: PhraseNote[] = [];
  backing.segments.forEach((segment, index) => {
    const duration = beatLength(segment, 3);
    for (let step = 0; step < 3; step++) {
      phrase.push({
        pc: pcs[(index + step) % pcs.length] ?? notePc(key.tonic),
        start: segment.start + step * duration,
        duration,
        segment: segment.index,
        target: step === 2,
      });
    }
  });
  return phrase;
}

function rootFifthPhrase(backing: RealizedPiece): PhraseNote[] {
  const phrase: PhraseNote[] = [];
  for (const segment of backing.segments) {
    const duration = beatLength(segment, 4);
    const roles: ChordToneRole[] = ["root", "fifth", "root", "fifth"];
    roles.forEach((role, step) => {
      phrase.push({
        pc: rolePc(segment, role),
        start: segment.start + step * duration,
        duration,
        segment: segment.index,
        target: role === "root",
      });
    });
  }
  return phrase;
}

function thirdFifthPhrase(backing: RealizedPiece): PhraseNote[] {
  const phrase: PhraseNote[] = [];
  for (const segment of backing.segments) {
    const duration = beatLength(segment, 3);
    const roles: ChordToneRole[] = ["third", "fifth", "third"];
    roles.forEach((role, step) => {
      phrase.push({
        pc: rolePc(segment, role),
        start: segment.start + step * duration,
        duration,
        segment: segment.index,
        target: role === "third",
      });
    });
  }
  return phrase;
}

function seventhPhrase(backing: RealizedPiece): PhraseNote[] {
  const phrase: PhraseNote[] = [];
  for (const segment of backing.segments) {
    const tones = chordTonePcs(segment);
    const duration = beatLength(segment, tones.length);
    tones.forEach((pc, step) => {
      phrase.push({
        pc,
        start: segment.start + step * duration,
        duration,
        segment: segment.index,
        target: step === tones.length - 1,
      });
    });
  }
  return phrase;
}

function arpeggioPhrase(
  backing: RealizedPiece,
  direction: "up" | "down" | undefined,
): PhraseNote[] {
  const phrase: PhraseNote[] = [];
  for (const segment of backing.segments) {
    const tones = chordTonePcs(segment).filter((pc, index, all) => all.indexOf(pc) === index);
    const run = direction === "down" ? [...tones].reverse() : tones;
    const duration = beatLength(segment, run.length);
    run.forEach((pc, step) => {
      phrase.push({
        pc,
        start: segment.start + step * duration,
        duration,
        segment: segment.index,
        target: step === 0,
      });
    });
  }
  return phrase;
}

function nearestScalePc(pcs: number[], wanted: number): number {
  let best = pcs[0] ?? wanted;
  let bestDistance = 12;
  for (const pc of pcs) {
    const distance = Math.min(mod(pc - wanted, 12), mod(wanted - pc, 12));
    if (distance < bestDistance) {
      best = pc;
      bestDistance = distance;
    }
  }
  return best;
}

function lickPhrase(
  backing: RealizedPiece,
  key: Key,
  scale: ScaleId,
  bars: number,
): PhraseNote[] {
  const pcs = scalePcs(key, scale);
  const phrase: PhraseNote[] = [];
  const totalBars = Math.max(1, bars);
  let cursor = 0;
  for (const segment of backing.segments) {
    if (cursor >= totalBars * backing.beatsPerBar) break;
    const steps = Math.max(2, Math.round(segment.duration / 0.5));
    const duration = segment.duration / steps;
    for (let step = 0; step < steps; step++) {
      const last = step === steps - 1;
      const tones = chordTonePcs(segment);
      const pc = last
        ? (tones[segment.index % tones.length] ?? nearestScalePc(pcs, rolePc(segment, "root")))
        : (pcs[(segment.index * 2 + step) % pcs.length] ?? notePc(key.tonic));
      phrase.push({
        pc,
        start: segment.start + step * duration,
        duration,
        segment: segment.index,
        target: last,
      });
    }
    cursor += segment.duration;
  }
  return phrase;
}

function callResponsePhrase(backing: RealizedPiece, bars: number): PhraseNote[] {
  const phrase: PhraseNote[] = [];
  backing.segments.forEach((segment, index) => {
    const duration = beatLength(segment, 2);
    const question = index % 2 === 0;
    phrase.push({
      pc: rolePc(segment, question ? "fifth" : "third"),
      start: segment.start,
      duration,
      segment: segment.index,
    });
    phrase.push({
      pc: rolePc(segment, question ? "third" : "root"),
      start: segment.start + duration,
      duration,
      segment: segment.index,
      target: !question,
    });
  });
  void bars;
  return phrase;
}

function transposePhrase(backing: RealizedPiece, semitones: number): PhraseNote[] {
  const phrase: PhraseNote[] = [];
  backing.segments.forEach((segment) => {
    const duration = beatLength(segment, 3);
    const motif = [rolePc(segment, "root"), rolePc(segment, "third"), rolePc(segment, "fifth")];
    motif.forEach((pc, step) => {
      phrase.push({
        pc,
        start: segment.start + step * duration,
        duration: duration / 2,
        segment: segment.index,
      });
      phrase.push({
        pc: mod(pc + semitones, 12),
        start: segment.start + step * duration + duration / 2,
        duration: duration / 2,
        segment: segment.index,
        target: step === 2,
      });
    });
  });
  return phrase;
}

function chordToneRole(value: string | undefined): ChordToneRole {
  if (value === "root" || value === "third" || value === "fifth" || value === "seventh") return value;
  return "third";
}

function chordTonesMode(exercise: PracticeExerciseSpec): "sevenths" | "thirds" | "roots" {
  if (exercise.content?.tone === "seventh") return "sevenths";
  if (exercise.content?.tone === "third") return "thirds";
  return "roots";
}

/** Übungstab for one Akkordfolge exercise, or null when the tab would reveal a search answer. */
export function realizeProgressionExerciseTab(input: {
  backing: RealizedPiece;
  exercise: PracticeExerciseSpec | null;
  melody?: LickContent | null | undefined;
  setup: GuitarSetup;
  wholeNeck?: boolean | undefined;
}): RealizedPiece | null {
  const { backing, exercise, setup } = input;
  const wholeNeck = input.wholeNeck === true;
  if (!exercise) return null;
  if (findingHidesPracticeTab(exercise.kind)) return null;
  if ((exercise.kind === "lick" || exercise.kind === "solo") && hasFixedMelody(input.melody ?? null)) {
    try {
      return realizeLick(input.melody!, backing.key, setup);
    } catch {
      return null;
    }
  }

  const scale = defaultScale(backing.key, exercise.content?.scale);
  let phrase: PhraseNote[] = [];
  switch (exercise.kind) {
    case "target_note":
      phrase = targetPhrase(backing, chordToneRole(exercise.content?.tone));
      break;
    case "phrasing":
      if (exercise.content?.maxNotes === 1) phrase = oneTonePhrase(backing);
      else if (exercise.content?.maxNotes === 2) phrase = twoTonePhrase(backing);
      else if (exercise.content?.maxNotes === 3) phrase = threeTonePhrase(backing, backing.key, scale);
      else phrase = twoTonePhrase(backing);
      break;
    case "chord_tones":
      if (chordTonesMode(exercise) === "sevenths") phrase = seventhPhrase(backing);
      else if (chordTonesMode(exercise) === "thirds") phrase = thirdFifthPhrase(backing);
      else phrase = rootFifthPhrase(backing);
      break;
    case "arpeggio":
      phrase = arpeggioPhrase(backing, exercise.content?.direction);
      break;
    case "lick":
    case "solo":
    case "free_improvisation":
      phrase = lickPhrase(
        backing,
        backing.key,
        scale,
        exercise.content?.bars ?? exercise.content?.minBars ?? (exercise.kind === "solo" ? 4 : 2),
      );
      break;
    case "call_response":
      phrase = callResponsePhrase(backing, exercise.content?.bars ?? 2);
      break;
    case "transpose":
      phrase = transposePhrase(backing, exercise.content?.semitones ?? 2);
      break;
    default:
      phrase = targetPhrase(backing, "root");
  }
  return realizePhrase(backing, phrase, setup, wholeNeck);
}

function scaleWindowPlaces(
  key: Key,
  scale: ScaleId,
  setup: GuitarSetup,
  wholeNeck: boolean,
): Place[] {
  const pcs = new Set(scalePcs(key, scale));
  const [low, high] = windowFor(setup, wholeNeck);
  const places: Place[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (let fret = low; fret <= high; fret++) {
      if (!pcs.has(pcAt(string, fret))) continue;
      places.push({ string, fret, midi: pitchAt(string, fret) });
    }
  }
  places.sort((left, right) => left.midi - right.midi || left.string - right.string);
  return places;
}

/** Short scale lick used as an example when the exercise has no stored melody. */
export function realizeScaleExampleTab(input: {
  key: Key;
  scale: ScaleId;
  setup: GuitarSetup;
  wholeNeck?: boolean | undefined;
  bars?: number | undefined;
}): RealizedPiece | null {
  const places = scaleWindowPlaces(input.key, input.scale, input.setup, input.wholeNeck === true);
  if (places.length === 0) return null;
  const bars = Math.max(1, input.bars ?? 1);
  const steps = bars * 8;
  const totalBeats = Math.max(4, steps * 0.5);
  const shell = realizeTonicShell(input.key, input.setup, totalBeats);
  const segment = shell.segments[0];
  if (!segment) return null;
  const notes: PlayedNote[] = [];
  let previous: Place | null = null;
  for (let index = 0; index < steps; index++) {
    const pool = places.filter((place) => !previous || place.string !== previous.string);
    const source = (pool.length > 0 ? pool : places)[mod(index * 3, (pool.length > 0 ? pool : places).length)];
    const place = pickPlace(source ? [source, ...places] : places, previous, index);
    if (!place) continue;
    notes.push(
      melodyNote(place, index, index * 0.5, 0.5, input.key, segment, index === 0 || index === steps - 1),
    );
    previous = place;
  }
  if (notes.length === 0) return null;
  return {
    ...shell,
    totalBeats: Math.max(shell.beatsPerBar, steps * 0.5),
    notes,
    rests: [],
  };
}
