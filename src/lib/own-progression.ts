import { chordRootKey, originalKeyOf } from "@/music/core/builder";
import type { ChordContent } from "@/music/core/content";
import {
  DEFAULT_OWN_BEATS,
  DEFAULT_OWN_POSITION,
  type ChordSpec,
  type Meter,
  type OwnChordBeats,
  type ProgressionContent,
  METERS,
  chordSpecSymbol,
  defaultOwnBeatsForMeter,
  isOwnChordBeats,
  ownSequenceBars,
} from "@/music/core/progression";
import {
  type ChordQuality,
  type Key,
  type Mode,
  type Naming,
  intervalFromSemitones,
  keyFromPc,
  keyId,
  notePc,
  parseKeyId,
} from "@/music/core/theory";
import { encodeProgression } from "@/lib/workspace-params";

export const OWN_SEQUENCE_MIN = 2;
export const OWN_SEQUENCE_MAX = 12;
export const OWN_SEQUENCE_START = 4;

export const OWN_BEAT_OPTIONS: { value: OwnChordBeats; label: string }[] = [
  { value: 4, label: "4 Viertel" },
  { value: 3, label: "3 Viertel" },
  { value: 2, label: "2 Viertel" },
  { value: 1, label: "1 Viertel" },
  { value: 0.5, label: "Achtel" },
];

export type OwnChordGroup = "dur" | "moll" | "spezial" | "sus" | "dim" | "7" | "add9";

export const OWN_CHORD_GROUPS: { id: OwnChordGroup; label: string }[] = [
  { id: "dur", label: "Dur" },
  { id: "moll", label: "Moll" },
  { id: "spezial", label: "Spezial" },
  { id: "sus", label: "sus" },
  { id: "dim", label: "dim" },
  { id: "7", label: "7" },
  { id: "add9", label: "add9" },
];

const GROUP_QUALITIES: Record<OwnChordGroup, ChordQuality[]> = {
  dur: ["maj"],
  moll: ["m"],
  spezial: ["5", "aug", "6", "m6", "mMaj7", "maj7#11"],
  sus: ["sus2", "sus4"],
  dim: ["dim", "dim7", "m7b5"],
  "7": ["7", "maj7", "m7"],
  add9: ["add9"],
};

export function qualitiesForGroup(group: OwnChordGroup, showSpecial: boolean): ChordQuality[] {
  const qualities = GROUP_QUALITIES[group];
  if (group !== "spezial" || showSpecial) return qualities;
  return qualities.filter((quality) => quality !== "mMaj7" && quality !== "maj7#11");
}

export interface OwnSlot {
  chord: ChordSpec | null;
}

export interface OwnSequenceDraft {
  title: string;
  tonicPc: number;
  mode: Mode;
  meter: Meter;
  slots: OwnSlot[];
}

export function sequenceKey(tonicPc: number, mode: Mode): Key {
  return keyFromPc(tonicPc, mode);
}

export function emptyOwnDraft(
  mode: Mode = "major",
  tonicPc = 0,
  meter: Meter = "4/4",
): OwnSequenceDraft {
  return {
    title: "Eigene Akkordfolge",
    tonicPc,
    mode,
    meter,
    slots: Array.from({ length: OWN_SEQUENCE_START }, () => ({ chord: null })),
  };
}

export function draftFromContent(
  content: ProgressionContent,
  keyIdValue: string,
  title: string,
  meter: Meter = "4/4",
): OwnSequenceDraft {
  const parsed = parseKeyId(keyIdValue);
  const tonicPc = parsed ? notePc(parsed.tonic) : content.mode === "major" ? 0 : 9;
  const slots: OwnSlot[] = content.chords.map((chord) => ({ chord: normalizeOwnChord(chord) }));
  while (slots.length < OWN_SEQUENCE_MIN) slots.push({ chord: null });
  return {
    title: title.trim() || "Eigene Akkordfolge",
    tonicPc,
    mode: content.mode,
    meter: content.meter ?? meter,
    slots,
  };
}

export function addOwnSlot(draft: OwnSequenceDraft): OwnSequenceDraft {
  if (draft.slots.length >= OWN_SEQUENCE_MAX) return draft;
  return { ...draft, slots: [...draft.slots, { chord: null }] };
}

export function removeOwnSlot(draft: OwnSequenceDraft, index: number): OwnSequenceDraft {
  if (draft.slots.length <= OWN_SEQUENCE_MIN) {
    return {
      ...draft,
      slots: draft.slots.map((slot, slotIndex) => (slotIndex === index ? { chord: null } : slot)),
    };
  }
  return { ...draft, slots: draft.slots.filter((_, slotIndex) => slotIndex !== index) };
}

export function defaultOwnChord(draft: OwnSequenceDraft): ChordSpec {
  return {
    root: "1",
    quality: draft.mode === "minor" ? "m" : "maj",
    beats: defaultOwnBeatsForMeter(draft.meter),
    position: DEFAULT_OWN_POSITION,
  };
}

export function ownDraftBars(draft: OwnSequenceDraft): number {
  const content = contentFromDraft(draft);
  if (!content) {
    const beats = filledOwnChords(draft).reduce(
      (sum, chord) => sum + (chord.beats ?? defaultOwnBeatsForMeter(draft.meter)),
      0,
    );
    return Math.max(1, Math.ceil(beats / METERS[draft.meter].beatsPerBar - 1e-9));
  }
  return ownSequenceBars(content, draft.meter);
}

export function normalizeOwnChord(chord: ChordSpec): ChordSpec {
  const next: ChordSpec = {
    root: chord.root,
    quality: chord.quality,
    beats: isOwnChordBeats(chord.beats) ? chord.beats : DEFAULT_OWN_BEATS,
    position: chord.position ?? DEFAULT_OWN_POSITION,
  };
  if (chord.frets && chord.frets.length === 6) next.frets = [...chord.frets];
  if (chord.typeLabel !== undefined) next.typeLabel = chord.typeLabel;
  return next;
}

export function filledOwnChords(draft: OwnSequenceDraft): ChordSpec[] {
  return draft.slots.flatMap((slot) => (slot.chord ? [normalizeOwnChord(slot.chord)] : []));
}

export function ownDraftError(draft: OwnSequenceDraft): string | null {
  const filled = filledOwnChords(draft);
  if (filled.length < OWN_SEQUENCE_MIN) return "Wähle mindestens zwei Akkorde.";
  if (draft.slots.some((slot) => !slot.chord)) return "Fülle jeden Platzhalter.";
  if (draft.slots.length > OWN_SEQUENCE_MAX) return "Maximal zwölf Akkorde pro Folge.";
  return null;
}

export function contentFromDraft(draft: OwnSequenceDraft): ProgressionContent | null {
  if (ownDraftError(draft)) return null;
  const key = sequenceKey(draft.tonicPc, draft.mode);
  return {
    mode: draft.mode,
    own: true,
    originalKey: keyId(key),
    meter: draft.meter,
    chords: filledOwnChords(draft),
  };
}

export function chordFromSaved(content: ChordContent, key: Key): ChordSpec {
  const stored = originalKeyOf(content);
  const rootKey = chordRootKey(content, stored);
  const chord: ChordSpec = {
    root: intervalFromSemitones(notePc(rootKey.tonic) - notePc(key.tonic)),
    quality: content.quality,
    beats: DEFAULT_OWN_BEATS,
    position: content.position ?? DEFAULT_OWN_POSITION,
    frets: [...content.frets],
  };
  if (content.typeLabel !== undefined) chord.typeLabel = content.typeLabel;
  return chord;
}

export function chordSpecLabel(spec: ChordSpec, key: Key, naming: Naming): string {
  return chordSpecSymbol(key, spec, naming);
}

export function ownPracticeHref(content: ProgressionContent, key: Key, meter?: Meter): string {
  const resolved = meter ?? content.meter ?? "4/4";
  const params = new URLSearchParams({
    c: encodeProgression(content),
    k: keyId(key),
  });
  if (resolved !== "4/4") params.set("m", resolved);
  return `/?${params.toString()}`;
}

export function ownPracticeSearch(
  content: ProgressionContent,
  key: Key,
  meter?: Meter,
): { c: string; k: string; m?: Meter } {
  const resolved = meter ?? content.meter ?? "4/4";
  return {
    c: encodeProgression(content),
    k: keyId(key),
    ...(resolved !== "4/4" ? { m: resolved } : {}),
  };
}

export function beatLabel(beats: OwnChordBeats | undefined): string {
  return OWN_BEAT_OPTIONS.find((option) => option.value === (beats ?? DEFAULT_OWN_BEATS))?.label ?? "4 Viertel";
}
