/**
 * Guitar-specific basics: tuning, guitar types, fretboard pitches and positions.
 */
import { type Naming, type Note, formatNote, mod, mustParseNote } from "../core/theory";

export type GuitarType = "western" | "electric";

export const GUITAR_TYPES: Record<GuitarType, { label: string; defaultMaxFret: number; hint: string }> = {
  western: { label: "Westerngitarre", defaultMaxFret: 15, hint: "Spielbar bis etwa Bund 15" },
  electric: { label: "E-Gitarre", defaultMaxFret: 22, hint: "Spielbar bis etwa Bund 22" },
};
export const GUITAR_TYPE_IDS = Object.keys(GUITAR_TYPES) as GuitarType[];

export const MIN_MAX_FRET = 12;
export const MAX_MAX_FRET = 24;
export const clampMaxFret = (fret: number): number =>
  Math.min(MAX_MAX_FRET, Math.max(MIN_MAX_FRET, Math.round(fret)));

export const isGuitarType = (value: unknown): value is GuitarType =>
  value === "western" || value === "electric";

/** Standard tuning, low to high: E A D G B e (German: E A D G H e). */
export const STRING_COUNT = 6;
export const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64] as const;
const OPEN_STRING_NOTES = ["E", "A", "D", "G", "B", "E"].map(mustParseNote);

export function stringName(stringIndex: number, naming: Naming = "international"): string {
  const note = OPEN_STRING_NOTES[stringIndex];
  if (!note) return "";
  const name = formatNote(note, naming);
  return stringIndex === 5 ? name.toLowerCase() : name;
}

/** pitch = open string pitch + fret number */
export function pitchAt(stringIndex: number, fret: number): number {
  return (OPEN_STRING_MIDI[stringIndex] ?? 0) + fret;
}

export const pcAt = (stringIndex: number, fret: number): number => mod(pitchAt(stringIndex, fret), 12);

export const midiToFrequency = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Selectable positions (first fret of the hand position) for a maximum fret. */
const POSITION_STEPS = [0, 3, 5, 7, 9, 12, 14, 17, 19, 21];
export const POSITION_SPAN = 4;

export function availablePositions(maxFret: number): number[] {
  return POSITION_STEPS.filter((position) => position === 0 || position + 3 <= maxFret);
}

/** Keeps the musical idea but moves it to the nearest position that is playable. */
export function clampPosition(position: number, maxFret: number): number {
  const positions = availablePositions(maxFret);
  let best = positions[0] ?? 0;
  for (const candidate of positions) {
    if (candidate <= position) best = candidate;
  }
  return best;
}

const ROMAN_POSITIONS = [
  "", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII",
  "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI", "XXII", "XXIII", "XXIV",
];

export function positionLabel(position: number): string {
  if (position === 0) return "Offene Lage";
  return `${ROMAN_POSITIONS[position] ?? position}. Lage`;
}

/** Fret window [low, high] of a position, never above the maximum fret. */
export function positionWindow(position: number, maxFret: number): [number, number] {
  const low = Math.min(position, Math.max(0, maxFret - POSITION_SPAN));
  return [low, Math.min(maxFret, low + POSITION_SPAN)];
}

export interface FretPosition {
  string: number;
  fret: number;
}

/** All places on the neck (up to maxFret) where a pitch class sounds. */
export function positionsOfPc(pc: number, maxFret: number, fromFret = 0): FretPosition[] {
  const result: FretPosition[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (let fret = fromFret; fret <= maxFret; fret++) {
      if (pcAt(string, fret) === mod(pc, 12)) result.push({ string, fret });
    }
  }
  return result;
}
