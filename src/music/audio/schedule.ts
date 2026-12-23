/**
 * Pure conversion of realized notes into audio events (no Web Audio here).
 * Guitar audio events map 1:1 to the PlayedNote list that also feeds the tab.
 */
import { type Articulation, METERS } from "../core/progression";
import { mod, notePc } from "../core/theory";
import { midiToFrequency } from "../guitar/fretboard";
import type { RealizedPiece } from "../guitar/realize";

export type Instrument = "guitar" | "bass" | "kick" | "snare" | "hat" | "click" | "accent";

export interface AudioEvent {
  /** Start in beats from the loop start. */
  time: number;
  /** Duration in beats. */
  duration: number;
  instrument: Instrument;
  midi?: number;
  frequency?: number;
  /** Guitar string, used for a natural strum order. */
  string?: number;
  articulation?: Articulation;
  bendSemitones?: number;
}

export function guitarAudioEvents(piece: RealizedPiece): AudioEvent[] {
  return piece.notes.map((note) => {
    const event: AudioEvent = {
      time: note.start,
      duration: note.duration,
      instrument: "guitar",
      midi: note.midi,
      frequency: midiToFrequency(note.midi),
      string: note.string,
    };
    if (note.articulation) event.articulation = note.articulation;
    if (note.bendSemitones !== undefined) event.bendSemitones = note.bendSemitones;
    return event;
  });
}

const DRUMS: Record<RealizedPiece["meter"], { kick: number[]; snare: number[]; hat: number[] }> = {
  "4/4": { kick: [0, 2], snare: [1, 3], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] },
  "3/4": { kick: [0], snare: [2], hat: [0, 1, 2] },
  "6/8": { kick: [0], snare: [1.5], hat: [0, 0.5, 1, 1.5, 2, 2.5] },
};

/** Backing band events for the whole loop: bass on the chord roots plus drums. */
export function backingAudioEvents(piece: RealizedPiece): AudioEvent[] {
  const events: AudioEvent[] = [];
  const bars = Math.round(piece.totalBeats / piece.beatsPerBar);
  const pattern = DRUMS[piece.meter];
  const bassHits = piece.meter === "4/4" ? [[0, 1.5], [2, 1], [3.5, 0.5]] : piece.meter === "3/4" ? [[0, 2], [2, 1]] : [[0, 1.5], [1.5, 1.5]];
  for (let bar = 0; bar < bars; bar++) {
    const barStart = bar * piece.beatsPerBar;
    for (const [offset, duration] of bassHits) {
      const time = barStart + (offset ?? 0);
      const segment =
        piece.segments.find((s) => time >= s.start - 1e-9 && time < s.start + s.duration - 1e-9) ??
        piece.segments[0];
      if (!segment) continue;
      const midi = 28 + mod(notePc(segment.resolved.root) - 4, 12);
      events.push({ time, duration: duration ?? 1, instrument: "bass", midi, frequency: midiToFrequency(midi) });
    }
    for (const offset of pattern.kick) events.push({ time: barStart + offset, duration: 0.25, instrument: "kick" });
    for (const offset of pattern.snare) events.push({ time: barStart + offset, duration: 0.25, instrument: "snare" });
    for (const offset of pattern.hat) events.push({ time: barStart + offset, duration: 0.1, instrument: "hat" });
  }
  return events;
}

/** Metronome clicks of one bar. */
export function clickEvents(meter: RealizedPiece["meter"]): AudioEvent[] {
  const { clicks, accents } = METERS[meter];
  return clicks.map((time) => ({
    time,
    duration: 0.1,
    instrument: accents.includes(time) ? "accent" : "click",
  }));
}
