import type { ProgressionContent } from "@/music/core/progression";
import { chordSpecSymbol, romanNumeral } from "@/music/core/progression";
import { type Key, type Mode, type Naming, keyFromPc, notePc } from "@/music/core/theory";

export function modeLabel(mode: Mode | string): string {
  if (mode === "major") return "Dur";
  if (mode === "minor") return "Moll";
  return mode;
}

export function progressionRomanLabel(content: ProgressionContent): string {
  return content.chords.map((chord) => romanNumeral(chord, content.mode)).join(" – ");
}

export function progressionOptionLabel(content: ProgressionContent): string {
  return `${progressionRomanLabel(content)} · ${modeLabel(content.mode)}`;
}

/** Chord names of a progression in the current tonic, using the progression's own mode. */
export function progressionChordLine(
  content: ProgressionContent,
  key: Key,
  naming: Naming,
): string {
  const keyed = key.mode === content.mode ? key : keyFromPc(notePc(key.tonic), content.mode);
  return content.chords.map((chord) => chordSpecSymbol(keyed, chord, naming)).join(" – ");
}
