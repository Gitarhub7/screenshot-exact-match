/**
 * Tab and fretboard views. Both are computed from the PlayedNote list only.
 */
import {
  type IntervalName,
  type Key,
  type Naming,
  type ScaleId,
  SCALES,
  formatNote,
  interval,
  mod,
  notePc,
  chordToneByRole,
  functionOverChord,
  intervalFromSemitones,
  type ChordToneRole,
} from "../core/theory";
import { ARTICULATION_LABELS } from "../core/progression";
import { STRING_COUNT, pcAt, pitchAt, positionWindow } from "./fretboard";
import { type PlayedNote, type RealizedPiece, spellPc } from "./realize";

export interface TabCell {
  column: number;
  string: number;
  fret: number;
  midi: number;
  /** Articulation sign shown after the fret number (b, /, h, p, ~). */
  sign: string;
  isTarget: boolean;
}

export interface TabBar {
  index: number;
  columns: number;
  /** Beats per column. */
  resolution: number;
  cells: TabCell[];
  rhythm: { column: number; label: string; rest: boolean }[];
  chords: { column: number; segment: number }[];
}

const RHYTHM_LABELS: [number, string][] = [
  [4, "1/1"],
  [3, "1/2."],
  [2, "1/2"],
  [1.5, "1/4."],
  [1, "1/4"],
  [0.75, "1/8."],
  [0.5, "1/8"],
  [0.25, "1/16"],
];

/** Note value of a duration in beats (quarter note = 1 beat). */
export function rhythmLabel(duration: number): string {
  const exact = RHYTHM_LABELS.find(([value]) => Math.abs(value - duration) < 1e-6);
  if (exact) return exact[1];
  const nearest = RHYTHM_LABELS.reduce((best, entry) =>
    Math.abs(entry[0] - duration) < Math.abs(best[0] - duration) ? entry : best,
  );
  return nearest[1];
}

export function buildTab(piece: RealizedPiece): TabBar[] {
  const onGrid = (value: number) => Math.abs(value * 2 - Math.round(value * 2)) < 1e-6;
  const fine = [...piece.notes, ...piece.rests].some(
    (e) => !onGrid(e.start) || !onGrid(e.duration),
  );
  const resolution = fine ? 0.25 : 0.5;
  const barCount = Math.max(1, Math.round(piece.totalBeats / piece.beatsPerBar));
  const columns = Math.round(piece.beatsPerBar / resolution);
  const bars: TabBar[] = Array.from({ length: barCount }, (_, index) => ({
    index,
    columns,
    resolution,
    cells: [],
    rhythm: [],
    chords: [],
  }));
  const locate = (start: number) => {
    const barIndex = Math.min(barCount - 1, Math.floor(start / piece.beatsPerBar + 1e-9));
    const column = Math.round((start - barIndex * piece.beatsPerBar) / resolution);
    return { bar: bars[barIndex], column };
  };

  const seenEvents = new Set<number>();
  for (const note of piece.notes) {
    const { bar, column } = locate(note.start);
    if (!bar) continue;
    bar.cells.push({
      column,
      string: note.string,
      fret: note.fret,
      midi: note.midi,
      sign: note.articulation ? ARTICULATION_LABELS[note.articulation].sign : "",
      isTarget: note.isTarget,
    });
    if (!seenEvents.has(note.eventId)) {
      seenEvents.add(note.eventId);
      bar.rhythm.push({ column, label: rhythmLabel(note.duration), rest: false });
    }
  }
  for (const rest of piece.rests) {
    const { bar, column } = locate(rest.start);
    bar?.rhythm.push({ column, label: rhythmLabel(rest.duration), rest: true });
  }
  for (const segment of piece.segments) {
    const { bar, column } = locate(segment.start);
    bar?.chords.push({ column, segment: segment.index });
    // A chord that lasts several bars is named again at each bar line.
    const end = segment.start + segment.duration;
    for (
      let beat = (Math.floor(segment.start / piece.beatsPerBar) + 1) * piece.beatsPerBar;
      beat < end - 1e-9;
      beat += piece.beatsPerBar
    ) {
      const next = locate(beat);
      next.bar?.chords.push({ column: next.column, segment: segment.index });
    }
  }
  return bars;
}

// ------------------------------------------------------------- fretboard

export type LabelMode = "intervals" | "notes";

export interface FretMarker {
  string: number;
  fret: number;
  midi: number;
  label: string;
  /** root / chord tone / plain scale note */
  kind: "root" | "tone" | "scale";
  /** Pitch belongs to the current scale, even when shown as a chord tone. */
  inScale?: boolean;
  /** Actually fretted in the current tab. */
  played: boolean;
  /** The note to land on at the next chord change. */
  target: boolean;
}

export interface ChordFocus {
  markers: FretMarker[];
  lowFret: number;
  highFret: number;
  targetLabel: string;
  targetNote: string;
  /** Pitch class of the target tone for the next chord, or -1 when none. */
  targetPc: number;
}

/**
 * Fretboard markers for one chord of a piece: the fretted notes (same as the tab),
 * chord tones and scale notes in the position, and the target for the next change.
 */
export function chordFocus(
  piece: RealizedPiece,
  segmentIndex: number,
  options: {
    labels: LabelMode;
    naming: Naming;
    targetRole: ChordToneRole;
    lookAheadFrets?: number;
    /** Mark the whole neck so a pannable board can reveal notes outside the current Lage. */
    fullNeck?: boolean;
  },
): ChordFocus {
  const segment = piece.segments[segmentIndex] ?? piece.segments[0];
  if (!segment) {
    return { markers: [], lowFret: 0, highFret: 4, targetLabel: "", targetNote: "", targetPc: -1 };
  }
  const played = new Map<string, PlayedNote>();
  for (const note of piece.notes) {
    if (note.segment === segment.index) played.set(`${note.string}:${note.fret}`, note);
  }
  const [windowLow, windowHigh] = options.fullNeck
    ? [0, piece.maxFret]
    : positionWindow(piece.position, piece.maxFret);
  let lowFret = windowLow;
  let highFret = windowHigh;
  for (const note of played.values()) {
    lowFret = Math.min(lowFret, note.fret);
    highFret = Math.max(highFret, note.fret);
  }
  if (!options.fullNeck && options.lookAheadFrets) {
    highFret = Math.min(piece.maxFret, highFret + options.lookAheadFrets);
  }

  // Target: a chord tone of the next different chord.
  let next = segment;
  for (let step = 1; step <= piece.segments.length; step++) {
    const candidate = piece.segments[mod(segment.index + step, piece.segments.length)];
    if (candidate && candidate.chordIndex !== segment.chordIndex) {
      next = candidate;
      break;
    }
  }
  const targetTone = chordToneByRole(next.resolved.quality, options.targetRole);
  const targetPc = mod(notePc(next.resolved.root) + interval(targetTone).semitones, 12);

  const tonicPc = notePc(piece.key.tonic);
  const scalePcs = SCALES[piece.key.mode === "major" ? "major" : "naturalMinor"].formula.map((n) =>
    mod(tonicPc + interval(n).semitones, 12),
  );
  const chordPcs = segment.resolved.notes.map(notePc);
  const rootPc = notePc(segment.resolved.root);

  const markers: FretMarker[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (let fret = lowFret; fret <= highFret; fret++) {
      const pc = pcAt(string, fret);
      const isPlayed = played.has(`${string}:${fret}`);
      const isChordTone = chordPcs.includes(pc);
      const isTarget = pc === targetPc;
      if (!isPlayed && !isChordTone && !isTarget && !scalePcs.includes(pc)) continue;
      const func: IntervalName = functionOverChord(
        segment.resolved.root,
        segment.resolved.quality,
        pc,
      );
      markers.push({
        string,
        fret,
        midi: pitchAt(string, fret),
        label:
          options.labels === "intervals"
            ? func
            : formatNote(spellPc(pc, piece.key, segment.resolved), options.naming),
        kind: pc === rootPc ? "root" : isChordTone ? "tone" : "scale",
        inScale: scalePcs.includes(pc),
        played: isPlayed,
        target: isTarget,
      });
    }
  }
  return {
    markers,
    lowFret,
    highFret,
    targetLabel: targetTone,
    targetNote: formatNote(spellPc(targetPc, piece.key, next.resolved), options.naming),
    targetPc,
  };
}

/** Fretboard markers of a scale, optionally limited to one position. */
export function scaleMarkers(
  key: Key,
  scale: ScaleId,
  options: { labels: LabelMode; naming: Naming; maxFret: number; position: number | null },
): FretMarker[] {
  const tonicPc = notePc(key.tonic);
  const formula = SCALES[scale].formula as readonly IntervalName[];
  const [low, high] =
    options.position === null
      ? [0, options.maxFret]
      : positionWindow(options.position, options.maxFret);
  const markers: FretMarker[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (let fret = low; fret <= high; fret++) {
      const pc = pcAt(string, fret);
      const name = formula.find((n) => mod(tonicPc + interval(n).semitones, 12) === pc);
      if (!name) continue;
      markers.push({
        string,
        fret,
        midi: pitchAt(string, fret),
        label:
          options.labels === "intervals"
            ? name
            : formatNote(
                {
                  letter: mod(key.tonic.letter + interval(name).number - 1, 7),
                  acc: accidentalFor(key, name),
                },
                options.naming,
              ),
        kind: name === "1" ? "root" : "scale",
        played: false,
        target: false,
      });
    }
  }
  return markers;
}

function accidentalFor(key: Key, name: IntervalName): number {
  const naturals = [0, 2, 4, 5, 7, 9, 11];
  const letter = mod(key.tonic.letter + interval(name).number - 1, 7);
  const pc = mod(notePc(key.tonic) + interval(name).semitones, 12);
  return mod(pc - (naturals[letter] ?? 0) + 6, 12) - 6;
}

/** "Where is the b7 from here": the nearest places of an interval above an anchor note. */
export function intervalTargets(
  anchor: { string: number; fret: number },
  semitones: number,
  maxFret: number,
  reach = 4,
): { string: number; fret: number; midi: number }[] {
  const pc = mod(pcAt(anchor.string, anchor.fret) + semitones, 12);
  const result: { string: number; fret: number; midi: number }[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (
      let fret = Math.max(0, anchor.fret - reach);
      fret <= Math.min(maxFret, anchor.fret + reach);
      fret++
    ) {
      if (pcAt(string, fret) === pc && !(string === anchor.string && fret === anchor.fret)) {
        result.push({ string, fret, midi: pitchAt(string, fret) });
      }
    }
  }
  return result;
}

export { intervalFromSemitones };
