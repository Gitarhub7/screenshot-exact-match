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

/** Dropdown heading: stored title when it is more than the roman formula, otherwise the mode. */
export function progressionOptionLabel(content: ProgressionContent, title?: string): string {
  const custom = title === undefined ? null : customProgressionTitle(title, content);
  const mode = modeLabel(content.mode);
  return custom ? `${custom} · ${mode}` : mode;
}

/** Closed practice-dropdown text: title if any, mode, then chords in the current key. */
export function progressionClosedLabel(
  content: ProgressionContent,
  key: Key,
  naming: Naming,
  title?: string,
): string {
  return `${progressionOptionLabel(content, title)} · ${progressionChordLine(content, key, naming)}`;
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

/** Same four chords can sit in relative major or minor; start and harmonic center differ. */
export function relativeAxisHint(content: ProgressionContent): string | null {
  const roman = progressionRomanLabel(content);
  if (content.mode === "major" && roman === "vi – IV – I – V") {
    return "Gleiche Akkorde wie i – VI – III – VII in Moll. Start und Schwerpunkt bleiben Dur.";
  }
  if (content.mode === "minor" && roman === "i – VI – III – VII") {
    return "Gleiche Akkorde wie vi – IV – I – V in Dur. Start und Schwerpunkt bleiben Moll.";
  }
  return null;
}

const formulaTokens = (text: string): string[] =>
  text.split(/[\s,–—|-]+/).filter((token) => token.length > 0);

/** The stored title when it says more than the roman formula; otherwise null. */
export function customProgressionTitle(title: string, content: ProgressionContent): string | null {
  const trimmed = title.trim();
  if (!trimmed) return null;
  const collapse = (tokens: string[]) =>
    tokens.filter((token, index) => token !== tokens[index - 1]).join(" ");
  const formula = content.chords.map((chord) => romanNumeral(chord, content.mode));
  return collapse(formulaTokens(trimmed)) === collapse(formula) ? null : trimmed;
}
