import { chordRootKey, originalKeyOf } from "@/music/core/builder";
import type { ChordContent } from "@/music/core/content";
import {
  clampBpm,
  type ChordSpec,
  type ProgressionContent,
} from "@/music/core/progression";
import {
  type Key,
  type Mode,
  type Naming,
  chordSymbol,
  intervalFromSemitones,
  keyFromPc,
  notePc,
  parseKeyId,
  transpose,
} from "@/music/core/theory";
import { encodeProgression } from "@/lib/workspace-params";

export const OWN_SEQUENCE_MIN = 2;
export const OWN_SEQUENCE_MAX = 8;

const MAJOR_BASIS: ChordSpec[] = [
  { root: "1", quality: "maj" },
  { root: "2", quality: "m" },
  { root: "3", quality: "m" },
  { root: "4", quality: "maj" },
  { root: "5", quality: "maj" },
  { root: "6", quality: "m" },
  { root: "7", quality: "dim" },
];

const MINOR_BASIS: ChordSpec[] = [
  { root: "1", quality: "m" },
  { root: "2", quality: "dim" },
  { root: "b3", quality: "maj" },
  { root: "4", quality: "m" },
  { root: "5", quality: "m" },
  { root: "b6", quality: "maj" },
  { root: "b7", quality: "maj" },
];

export function basisChords(mode: Mode): ChordSpec[] {
  return mode === "major" ? MAJOR_BASIS : MINOR_BASIS;
}

/** Keeps the stored tonic and applies the chosen mode. The key itself stays fixed. */
export function sequenceKey(storedKeyId: string, mode: Mode): Key {
  const parsed = parseKeyId(storedKeyId);
  const pc = parsed ? notePc(parsed.tonic) : mode === "major" ? 0 : 9;
  return keyFromPc(pc, mode);
}

export function chordSpecFromContent(content: ChordContent, key: Key): ChordSpec {
  const stored = originalKeyOf(content);
  const rootKey = chordRootKey(content, stored);
  return {
    root: intervalFromSemitones(notePc(rootKey.tonic) - notePc(key.tonic)),
    quality: content.quality,
  };
}

export function chordSpecLabel(spec: ChordSpec, key: Key, naming: Naming): string {
  return chordSymbol(transpose(key.tonic, spec.root), spec.quality, naming);
}

export function replaceSequenceChord(
  content: ProgressionContent,
  index: number,
  chord: ChordSpec,
): ProgressionContent {
  if (index < 0 || index >= content.chords.length) return content;
  return {
    ...content,
    chords: content.chords.map((entry, current) => (current === index ? chord : entry)),
  };
}

export function addSequenceChord(content: ProgressionContent, chord: ChordSpec): ProgressionContent {
  if (content.chords.length >= OWN_SEQUENCE_MAX) return content;
  return { ...content, chords: [...content.chords, chord] };
}

export function removeLastSequenceChord(content: ProgressionContent): ProgressionContent {
  if (content.chords.length <= 1) return content;
  return { ...content, chords: content.chords.slice(0, -1) };
}

export function sequencePracticeHref(input: {
  content: ProgressionContent;
  keyId: string;
  bpm: number;
  barsPerChord: 1 | 2;
}): string {
  const params = new URLSearchParams({
    c: encodeProgression(input.content),
    k: input.keyId,
    bpm: String(clampBpm(input.bpm)),
  });
  if (input.barsPerChord === 2) params.set("len", "2");
  return `/?${params.toString()}`;
}
