import type { Template } from "@/lib/data";
import { hasFixedMelody } from "@/music/core/builder";
import {
  type ChordContent,
  type LickContent,
  parseChordContent,
  parseLickContent,
} from "@/music/core/content";
import { chordTemplates, melodyTemplates } from "@/lib/templates";

export type BuilderOffer = "adapt" | "plan" | "chord" | null;

const MELODY_KINDS = new Set(["lick", "solo", "arpeggio"]);
const PLAN_KINDS = new Set(["lick", "solo", "arpeggio", "free_improvisation", "phrasing", "call_response"]);

export function melodyTemplate(
  templates: readonly Template[],
  templateId: string | undefined,
): LickContent | null {
  if (!templateId) return null;
  return melodyTemplates([...templates]).find((entry) => entry.template.id === templateId)?.content ?? null;
}

export function chordTemplate(
  templates: readonly Template[],
  templateId: string | undefined,
): ChordContent | null {
  if (!templateId) return null;
  return chordTemplates([...templates]).find((entry) => entry.template.id === templateId)?.content ?? null;
}

export function builderOffer(kind: string, melody: LickContent | null, chord: ChordContent | null): BuilderOffer {
  if (kind === "chord_builder") return "chord";
  if (MELODY_KINDS.has(kind) && hasFixedMelody(melody)) return "adapt";
  if (PLAN_KINDS.has(kind) && !hasFixedMelody(melody) && !chord) return "plan";
  return null;
}

export function parseMelodyContent(value: unknown): LickContent | null {
  return parseLickContent(value);
}

export function parseChordTemplate(value: unknown): ChordContent | null {
  return parseChordContent(value);
}
