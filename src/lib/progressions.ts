import type { ProgressionContent } from "@/music/core/progression";
import { romanNumeral } from "@/music/core/progression";
import type { Mode } from "@/music/core/theory";

export function modeLabel(mode: Mode | string): string {
  if (mode === "major") return "Dur";
  if (mode === "minor") return "Moll";
  return mode;
}

export function progressionOptionLabel(content: ProgressionContent): string {
  const roman = content.chords.map((chord) => romanNumeral(chord, content.mode)).join(" – ");
  return `${roman} · ${modeLabel(content.mode)}`;
}
