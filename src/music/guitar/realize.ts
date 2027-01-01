/**
 * Turns abstract musical events into guitar notes (string + fret + pitch).
 * The resulting PlayedNote list is the one source for tab, fretboard and audio,
 * so they can never disagree. Nothing is ever placed above the maximum fret.
 */
import {
  type ChordQuality,
  type IntervalName,
  type Key,
  type Mode,
  type Note,
  type ScaleId,
  SCALES,
  functionOverChord,
  interval,
  intervalFromSemitones,
  mod,
  notePc,
  parseKeyId,
  transpose,
} from "../core/theory";
import {
  type AbstractEvent,
  type Articulation,
  type Meter,
  type PlanOptions,
  type ProgressionContent,
  type ResolvedChord,
  type Segment,
  type Variant,
  METERS,
  buildPlan,
  resolveChord,
} from "../core/progression";
import type { ChordContent, LickContent } from "../core/content";
import { OPEN_STRING_MIDI, STRING_COUNT, pcAt, pitchAt, positionWindow } from "./fretboard";
import { type Voicing, voicingFor, voicingFromFrets } from "./voicings";

export interface GuitarSetup {
  maxFret: number;
  position: number;
}

export interface PlayedNote {
  eventId: number;
  start: number;
  duration: number;
  string: number;
  fret: number;
  midi: number;
  note: Note;
  /** Function of the note over the current chord (1, b3, 3, 5, b7, 7, ...). */
  func: IntervalName;
  role: "chord" | "bass" | "melody";
  segment: number;
  articulation?: Articulation;
  bendSemitones?: number;
  isTarget: boolean;
}

export interface RealizedSegment extends Segment {
  resolved: ResolvedChord;
  voicing: Voicing;
}

export interface RealizedPiece {
  key: Key;
  meter: Meter;
  beatsPerBar: number;
  totalBeats: number;
  maxFret: number;
  position: number;
  segments: RealizedSegment[];
  notes: PlayedNote[];
  rests: { start: number; duration: number }[];
}

/** Correct spelling of a pitch class in a key (and over a chord, if given). */
export function spellPc(pc: number, key: Key, chord?: ResolvedChord): Note {
  const wanted = mod(pc, 12);
  const fromChord = chord?.notes.find((note) => notePc(note) === wanted);
  if (fromChord) return fromChord;
  const scale = SCALES[key.mode === "major" ? "major" : "naturalMinor"].formula;
  for (const name of scale) {
    const note = transpose(key.tonic, name);
    if (notePc(note) === wanted) return note;
  }
  return transpose(key.tonic, intervalFromSemitones(wanted - notePc(key.tonic)));
}

interface Placement {
  string: number;
  fret: number;
  midi: number;
}

function placeInWindow(midi: number, low: number, high: number): Placement | null {
  let best: Placement | null = null;
  for (let string = 0; string < STRING_COUNT; string++) {
    const fret = midi - (OPEN_STRING_MIDI[string] ?? 0);
    if (fret < low || fret > high) continue;
    if (!best || fret < best.fret) best = { string, fret, midi };
  }
  return best;
}

/**
 * Places a melody (semitones above a tonic) inside a hand position.
 * Picks the octave that fits the position; widens the window if needed,
 * but never goes above maxFret.
 */
export function fretMelody(
  semitones: number[],
  tonicPc: number,
  setup: GuitarSetup,
): Placement[] {
  if (semitones.length === 0) return [];
  const [low, high] = positionWindow(setup.position, setup.maxFret);
  for (let widen = 0; widen <= setup.maxFret; widen++) {
    const lo = Math.max(0, low - widen);
    const hi = Math.min(setup.maxFret, high + widen);
    const center = pitchAt(3, (lo + hi) / 2);
    let best: Placement[] | null = null;
    let bestDistance = Infinity;
    for (let tonic = 24 + mod(tonicPc, 12); tonic <= 96; tonic += 12) {
      const placed: Placement[] = [];
      for (const value of semitones) {
        const placement = placeInWindow(tonic + value, lo, hi);
        if (!placement) break;
        placed.push(placement);
      }
      if (placed.length !== semitones.length) continue;
      const average = placed.reduce((sum, p) => sum + p.midi, 0) / placed.length;
      const distance = Math.abs(average - center);
      if (distance < bestDistance) {
        best = placed;
        bestDistance = distance;
      }
    }
    if (best) return best;
  }
  throw new Error("Melody cannot be placed on the fretboard");
}

function lowestNote(voicing: Voicing): Placement {
  for (let string = 0; string < STRING_COUNT; string++) {
    const fret = voicing.frets[string];
    if (fret !== null && fret !== undefined) return { string, fret, midi: pitchAt(string, fret) };
  }
  return { string: 0, fret: 0, midi: pitchAt(0, 0) };
}

/** Bass passing tone on the low strings, close to the hand and to the next bass note. */
function placeBass(pc: number, current: Voicing, next: Voicing, maxFret: number): Placement {
  const target = lowestNote(next).midi;
  const anchor = current.hasOpen ? 0 : current.lowFret;
  let best: Placement | null = null;
  let bestCost = Infinity;
  for (let string = 0; string <= 3; string++) {
    for (let fret = 0; fret <= maxFret; fret++) {
      if (pcAt(string, fret) !== mod(pc, 12)) continue;
      const midi = pitchAt(string, fret);
      const reach = fret === 0 ? 0 : Math.max(0, anchor - 1 - fret, fret - (anchor + 4));
      const value = Math.abs(midi - target) + 4 * reach;
      if (value < bestCost) {
        best = { string, fret, midi };
        bestCost = value;
      }
    }
  }
  return best ?? lowestNote(current);
}

const LINKED_ARTICULATIONS = new Set<Articulation>(["hammer", "pull", "slide", "trill"]);

/** Hammer-ons, pull-offs, slides and trills only work along one string. */
function cleanArticulation(
  articulation: Articulation | undefined,
  previous: Placement | undefined,
  current: Placement,
): Articulation | undefined {
  if (!articulation || !LINKED_ARTICULATIONS.has(articulation)) return articulation;
  if (!previous || previous.string !== current.string || previous.fret === current.fret) {
    return undefined;
  }
  if (articulation === "hammer" && current.fret < previous.fret) return "pull";
  if (articulation === "pull" && current.fret > previous.fret) return "hammer";
  return articulation;
}

function realizeEvents(
  events: AbstractEvent[],
  segments: RealizedSegment[],
  key: Key,
  setup: GuitarSetup,
): { notes: PlayedNote[]; rests: { start: number; duration: number }[] } {
  const notes: PlayedNote[] = [];
  const rests: { start: number; duration: number }[] = [];
  const tonicPc = notePc(key.tonic);

  // Melody runs are fretted together so they stay in one hand position.
  const melodyPlacement = new Map<number, { placement: Placement; articulation?: Articulation }>();
  let run: AbstractEvent[] = [];
  const flush = () => {
    if (run.length === 0) return;
    const values = run.map((e) => interval(e.degree ?? "1").semitones + 12 * (e.octave ?? 0));
    const placed = fretMelody(values, tonicPc, setup);
    run.forEach((event, i) => {
      const placement = placed[i];
      if (!placement) return;
      const articulation = cleanArticulation(event.articulation, placed[i - 1], placement);
      melodyPlacement.set(event.id, articulation ? { placement, articulation } : { placement });
    });
    run = [];
  };
  for (const event of events) {
    if (event.kind === "note" && event.role !== "bass") run.push(event);
    else if (event.kind === "rest") continue;
    else flush();
  }
  flush();

  for (const event of events) {
    const segment = segments[event.segment];
    if (!segment) continue;
    if (event.kind === "rest") {
      rests.push({ start: event.start, duration: event.duration });
      continue;
    }
    if (event.kind === "chord") {
      segment.voicing.frets.forEach((fret, string) => {
        if (fret === null) return;
        const midi = pitchAt(string, fret);
        notes.push({
          eventId: event.id,
          start: event.start,
          duration: event.duration,
          string,
          fret,
          midi,
          note: spellPc(midi, key, segment.resolved),
          func: functionOverChord(segment.resolved.root, segment.resolved.quality, midi),
          role: "chord",
          segment: segment.index,
          isTarget: false,
        });
      });
      continue;
    }
    let placement: Placement;
    let articulation = event.articulation;
    if (event.role === "bass") {
      const next = segments[mod(segment.index + 1, segments.length)] ?? segment;
      const pc = tonicPc + interval(event.degree ?? "1").semitones;
      placement = placeBass(pc, segment.voicing, next.voicing, setup.maxFret);
    } else {
      const placed = melodyPlacement.get(event.id);
      if (!placed) continue;
      placement = placed.placement;
      articulation = placed.articulation;
    }
    const played: PlayedNote = {
      eventId: event.id,
      start: event.start,
      duration: event.duration,
      string: placement.string,
      fret: placement.fret,
      midi: placement.midi,
      note: transposeDegree(key, event.degree ?? "1"),
      func: functionOverChord(segment.resolved.root, segment.resolved.quality, placement.midi),
      role: event.role === "bass" ? "bass" : "melody",
      segment: segment.index,
      isTarget: event.target === true,
    };
    if (articulation) played.articulation = articulation;
    if (articulation === "bend" || articulation === "preBend") {
      played.bendSemitones = event.bendSemitones ?? 2;
    }
    notes.push(played);
  }
  notes.sort((a, b) => a.start - b.start || a.string - b.string);
  return { notes, rests };
}

const transposeDegree = (key: Key, degree: IntervalName): Note => transpose(key.tonic, degree);

export interface RealizeOptions extends PlanOptions, GuitarSetup {}

/** Realizes a degree-based progression in a key for a guitar. */
export function realizeProgression(
  content: ProgressionContent,
  key: Key,
  options: RealizeOptions,
): RealizedPiece {
  const plan = buildPlan(content, options);
  const style = options.variant === "profi" ? "compact" : "full";
  const segments: RealizedSegment[] = [];
  let previous: Voicing | null = null;
  const storedKey = content.own ? parseKeyId(content.originalKey) : null;
  const transposeBy = storedKey ? notePc(key.tonic) - notePc(storedKey.tonic) : 0;
  for (const segment of plan.segments) {
    const wanted = resolveChord(key, segment.chord);
    const exact = exactOwnVoicing(segment.chord.frets, transposeBy, options.maxFret);
    if (exact) {
      const chord = { ...segment.chord, root: segment.chord.root, quality: segment.chord.quality };
      segments.push({ ...segment, chord, resolved: wanted, voicing: exact });
      previous = exact;
      continue;
    }
    const { voicing, quality } = voicingFor(wanted.root, wanted.quality, {
      maxFret: options.maxFret,
      position: segment.chord.position ?? options.position,
      style,
      previous,
    });
    // If only a simpler chord is playable here, show and play that one.
    const chord = { ...segment.chord, root: segment.chord.root, quality };
    segments.push({ ...segment, chord, resolved: resolveChord(key, chord), voicing });
    previous = voicing;
  }
  const { notes, rests } = realizeEvents(plan.events, segments, key, options);
  return {
    key,
    meter: options.meter,
    beatsPerBar: METERS[options.meter].beatsPerBar,
    totalBeats: plan.totalBeats,
    maxFret: options.maxFret,
    position: options.position,
    segments,
    notes,
    rests,
  };
}

function exactOwnVoicing(
  frets: (number | null)[] | undefined,
  transposeBy: number,
  maxFret: number,
): Voicing | null {
  if (!frets || frets.length !== 6) return null;
  const shifted = frets.map((fret) => (fret === null ? null : fret + transposeBy));
  if (shifted.some((fret) => fret !== null && (fret < 0 || fret > maxFret))) return null;
  return voicingFromFrets(shifted);
}

const tonicQuality = (mode: Mode): ChordQuality => (mode === "minor" ? "m" : "maj");

/** Realizes a lick template (degrees + rhythm + articulation) in a key. */
export function realizeLick(lick: LickContent, key: Key, setup: GuitarSetup): RealizedPiece {
  const meter = lick.meter ?? "4/4";
  const beatsPerBar = METERS[meter].beatsPerBar;
  const bars = lick.bars && lick.bars > 0 ? lick.bars : Math.max(1, Math.ceil(lick.beats / beatsPerBar));
  const totalBeats = bars * beatsPerBar;
  const chord = { root: "1" as const, quality: tonicQuality(lick.mode) };
  const resolved = resolveChord(key, chord);
  const { voicing } = voicingFor(resolved.root, resolved.quality, {
    maxFret: setup.maxFret,
    position: setup.position,
    style: "full",
  });
  const segments: RealizedSegment[] = [
    { index: 0, chordIndex: 0, chord, start: 0, duration: totalBeats, resolved, voicing },
  ];
  const events: AbstractEvent[] = lick.events.map((source, id) => {
    const event: AbstractEvent = {
      id,
      kind: source.degree ? "note" : "rest",
      start: source.start,
      duration: source.duration,
      segment: 0,
    };
    if (source.degree) {
      event.degree = source.degree;
      event.octave = source.octave ?? 0;
      event.role = "melody";
    }
    if (source.articulation) event.articulation = source.articulation;
    if (source.bendSemitones !== undefined) event.bendSemitones = source.bendSemitones;
    if (source.target) event.target = true;
    return event;
  });
  const realized = realizeEvents(events, segments, key, setup);
  const notes = realized.notes.map((note) => {
    const source = lick.events[note.eventId];
    if (
      source?.string === undefined ||
      source.fret === undefined ||
      source.fret > setup.maxFret
    ) {
      return note;
    }
    const midi = pitchAt(source.string, source.fret);
    if (mod(midi, 12) !== mod(note.midi, 12)) return note;
    return { ...note, string: source.string, fret: source.fret, midi };
  });
  notes.forEach((note, index) => {
    const source = lick.events[note.eventId];
    if (!source?.articulation) return;
    const previous = notes[index - 1];
    const articulation = cleanArticulation(
      source.articulation,
      previous
        ? { string: previous.string, fret: previous.fret, midi: previous.midi }
        : undefined,
      { string: note.string, fret: note.fret, midi: note.midi },
    );
    if (articulation) note.articulation = articulation;
    else delete note.articulation;
    if (articulation === "bend" || articulation === "preBend") {
      note.bendSemitones = source.bendSemitones ?? 2;
    } else {
      delete note.bendSemitones;
    }
  });
  return {
    key,
    meter,
    beatsPerBar,
    totalBeats,
    maxFret: setup.maxFret,
    position: setup.position,
    segments,
    notes,
    rests: realized.rests,
  };
}

export const DEFAULT_POSITION: Record<Variant, { western: number; electric: number }> = {
  basis: { western: 0, electric: 0 },
  aufgepeppt: { western: 0, electric: 0 },
  profi: { western: 5, electric: 7 },
};

interface TabPlace {
  string: number;
  fret: number;
  midi: number;
}

function tonicChord(mode: Mode): { root: IntervalName; quality: ChordQuality } {
  return { root: "1", quality: mode === "minor" ? "m" : "maj" };
}

function pieceShell(
  key: Key,
  setup: GuitarSetup,
  meter: Meter,
  totalBeats: number,
  chord: { root: IntervalName; quality: ChordQuality },
  voicing: Voicing,
  notes: PlayedNote[],
  rests: { start: number; duration: number }[] = [],
): RealizedPiece {
  const resolved = resolveChord(key, chord);
  return {
    key,
    meter,
    beatsPerBar: METERS[meter].beatsPerBar,
    totalBeats,
    maxFret: setup.maxFret,
    position: setup.position,
    segments: [
      {
        index: 0,
        chordIndex: 0,
        chord,
        start: 0,
        duration: totalBeats,
        resolved,
        voicing,
      },
    ],
    notes,
    rests,
  };
}

function melodyNote(
  place: TabPlace,
  eventId: number,
  start: number,
  duration: number,
  key: Key,
  chord: ResolvedChord,
  isTarget: boolean,
  segment = 0,
): PlayedNote {
  return {
    eventId,
    start,
    duration,
    string: place.string,
    fret: place.fret,
    midi: place.midi,
    note: spellPc(place.midi, key, chord),
    func: functionOverChord(chord.root, chord.quality, place.midi),
    role: "melody",
    segment,
    isTarget,
  };
}

function chordNotesFromVoicing(
  voicing: Voicing,
  eventId: number,
  start: number,
  duration: number,
  key: Key,
  chord: ResolvedChord,
  segment = 0,
): PlayedNote[] {
  const notes: PlayedNote[] = [];
  voicing.frets.forEach((fret, string) => {
    if (fret === null) return;
    const midi = pitchAt(string, fret);
    notes.push({
      eventId,
      start,
      duration,
      string,
      fret,
      midi,
      note: spellPc(midi, key, chord),
      func: functionOverChord(chord.root, chord.quality, midi),
      role: "chord",
      segment,
      isTarget: false,
    });
  });
  return notes;
}

function soundingPlaces(voicing: Voicing): TabPlace[] {
  return voicing.frets
    .map((fret, string) => (fret === null ? null : { string, fret, midi: pitchAt(string, fret) }))
    .filter((place): place is TabPlace => place !== null);
}

/** Empty tonic shell so a scale example can sit on one segment without a backing tab. */
export function realizeTonicShell(
  key: Key,
  setup: GuitarSetup,
  totalBeats: number,
  meter: Meter = "4/4",
): RealizedPiece {
  const chord = tonicChord(key.mode);
  const resolved = resolveChord(key, chord);
  const { voicing } = voicingFor(resolved.root, resolved.quality, {
    maxFret: setup.maxFret,
    position: setup.position,
    style: "full",
  });
  return pieceShell(key, setup, meter, totalBeats, chord, voicing, []);
}

function scalePlaces(key: Key, scale: ScaleId, setup: GuitarSetup, wholeNeck: boolean): TabPlace[] {
  const tonicPc = notePc(key.tonic);
  const pcs = new Set(
    SCALES[scale].formula.map((name) => mod(tonicPc + interval(name).semitones, 12)),
  );
  const [low, high] = wholeNeck ? [0, setup.maxFret] : positionWindow(setup.position, setup.maxFret);
  const places: TabPlace[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (let fret = low; fret <= high; fret++) {
      if (!pcs.has(pcAt(string, fret))) continue;
      places.push({ string, fret, midi: pitchAt(string, fret) });
    }
  }
  places.sort((left, right) => left.midi - right.midi || left.string - right.string);
  if (!wholeNeck || places.length <= 16) return places;
  const start = places.findIndex((place) => mod(place.midi, 12) === tonicPc);
  const from = start >= 0 ? start : 0;
  const octave: TabPlace[] = [];
  const seen = new Set<number>();
  for (let index = from; index < places.length && octave.length < SCALES[scale].formula.length; index++) {
    const place = places[index];
    if (!place) continue;
    const pc = mod(place.midi, 12);
    if (seen.has(pc)) continue;
    seen.add(pc);
    octave.push(place);
  }
  return octave.length > 0 ? octave : places.slice(0, 16);
}

/** Scale notes of the current Lage, up and back down, as a playable tab. */
export function realizeScale(
  key: Key,
  scale: ScaleId,
  setup: GuitarSetup,
  options?: { wholeNeck?: boolean; meter?: Meter },
): RealizedPiece {
  const meter = options?.meter ?? "4/4";
  const beatsPerBar = METERS[meter].beatsPerBar;
  const path = scalePlaces(key, scale, setup, options?.wholeNeck === true);
  const run = path.length > 1 ? [...path, ...path.slice(0, -1).reverse()] : path;
  const duration = 0.5;
  const totalBeats = Math.max(beatsPerBar, Math.ceil((run.length * duration) / beatsPerBar) * beatsPerBar);
  const chord = tonicChord(key.mode);
  const resolved = resolveChord(key, chord);
  const { voicing } = voicingFor(resolved.root, resolved.quality, {
    maxFret: setup.maxFret,
    position: setup.position,
    style: "full",
  });
  const notes = run.map((place, index) =>
    melodyNote(place, index, index * duration, duration, key, resolved, index === 0),
  );
  return pieceShell(key, setup, meter, totalBeats, chord, voicing, notes);
}

/** One chord voicing as a tab: four strums, or the grip as an arpeggio. */
export function realizeVoicingTab(
  voicing: Voicing,
  root: Note,
  quality: ChordQuality,
  key: Key,
  setup: GuitarSetup,
  options?: { arpeggio?: boolean; meter?: Meter },
): RealizedPiece {
  if (!options?.arpeggio) {
    return realizeVoicingSequence([voicing], root, quality, key, setup, options);
  }
  const meter = options.meter ?? "4/4";
  const beatsPerBar = METERS[meter].beatsPerBar;
  const chord = { root: "1" as const, quality };
  const resolved = resolveChord(keyFromVoicingRoot(root, key), { root: "1", quality });
  const sounding = soundingPlaces(voicing);
  const run = sounding.length > 1 ? [...sounding, ...sounding.slice(0, -1).reverse()] : sounding;
  const duration = 0.5;
  const totalBeats = Math.max(
    beatsPerBar,
    Math.ceil((run.length * duration) / beatsPerBar) * beatsPerBar,
  );
  const notes = run.map((place, index) =>
    melodyNote(place, index, index * duration, duration, key, resolved, index === 0),
  );
  return pieceShell(key, setup, meter, totalBeats, chord, voicing, notes);
}

function keyFromVoicingRoot(root: Note, key: Key): Key {
  return { tonic: root, mode: key.mode };
}

/**
 * Displayed chord grips one after another, each filling one bar.
 * Rhythm strums four quarters; an arpeggio walks the grip in eighths.
 */
export function realizeVoicingSequence(
  voicings: readonly Voicing[],
  root: Note,
  quality: ChordQuality,
  key: Key,
  setup: GuitarSetup,
  options?: { arpeggio?: boolean; meter?: Meter },
): RealizedPiece {
  if (voicings.length === 0) throw new Error("No voicing");
  const meter = options?.meter ?? "4/4";
  const beatsPerBar = METERS[meter].beatsPerBar;
  const chord = { root: "1" as const, quality };
  const resolved = resolveChord(keyFromVoicingRoot(root, key), { root: "1", quality });
  const segments: RealizedSegment[] = voicings.map((voicing, index) => ({
    index,
    chordIndex: index,
    chord,
    start: index * beatsPerBar,
    duration: beatsPerBar,
    resolved,
    voicing,
  }));
  const notes: PlayedNote[] = [];
  let eventId = 0;
  voicings.forEach((voicing, index) => {
    const barStart = index * beatsPerBar;
    if (options?.arpeggio) {
      const sounding = soundingPlaces(voicing);
      if (sounding.length === 0) return;
      const steps = Math.round(beatsPerBar / 0.5);
      for (let step = 0; step < steps; step++) {
        const place = sounding[step % sounding.length];
        if (!place) continue;
        notes.push(
          melodyNote(
            place,
            eventId,
            barStart + step * 0.5,
            0.5,
            key,
            resolved,
            index === 0 && step === 0,
            index,
          ),
        );
        eventId += 1;
      }
      return;
    }
    for (let beat = 0; beat < beatsPerBar; beat++) {
      notes.push(
        ...chordNotesFromVoicing(voicing, eventId, barStart + beat, 1, key, resolved, index),
      );
      eventId += 1;
    }
  });
  return {
    key,
    meter,
    beatsPerBar,
    totalBeats: voicings.length * beatsPerBar,
    maxFret: setup.maxFret,
    position: setup.position,
    segments,
    notes,
    rests: [],
  };
}

/** Stored builder chord, using the written frets. */
export function realizeChordContent(
  content: ChordContent,
  key: Key,
  setup: GuitarSetup,
  options?: { arpeggio?: boolean },
): RealizedPiece | null {
  const voicing = voicingFromFrets(content.frets);
  if (!voicing) return null;
  const root = transpose(key.tonic, content.root);
  return realizeVoicingTab(voicing, root, content.quality, key, setup, options);
}
