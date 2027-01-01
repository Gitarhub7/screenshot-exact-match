import type { Template } from "@/lib/data";
import { hasFixedMelody } from "@/music/core/builder";
import type { BuilderTemplateType, ChordContent, LickContent } from "@/music/core/content";
import { chordTemplates, melodyTemplates } from "@/lib/templates";

export type BuilderOffer = "adapt" | "plan" | "chord" | null;

const MELODY_KINDS = new Set([
  "lick",
  "solo",
  "arpeggio",
  "phrasing",
  "free_improvisation",
  "call_response",
  "transpose",
  "target_note",
]);
const PLAN_KINDS = new Set([
  "lick",
  "solo",
  "arpeggio",
  "free_improvisation",
  "phrasing",
  "call_response",
]);
const CHORD_KINDS = new Set(["chord_builder", "rhythm", "chord_tones"]);
const MELODY_TYPES: readonly BuilderTemplateType[] = ["lick", "solo"];
const CHORD_TYPES: readonly BuilderTemplateType[] = ["chord"];
const ALL_BUILDER_TYPES: readonly BuilderTemplateType[] = ["lick", "solo", "chord"];

/** Builder tab types an exercise of this kind may link to. Empty when it links none. */
export function linkableBuilderTypes(kind: string): readonly BuilderTemplateType[] {
  if (kind === "arpeggio") return ALL_BUILDER_TYPES;
  if (CHORD_KINDS.has(kind)) return CHORD_TYPES;
  return MELODY_KINDS.has(kind) ? MELODY_TYPES : [];
}

export function canLinkBuilderTab(kind: string): boolean {
  return linkableBuilderTypes(kind).length > 0;
}

export function melodyTemplate(
  templates: readonly Template[],
  templateId: string | undefined,
): LickContent | null {
  if (!templateId) return null;
  return (
    melodyTemplates([...templates]).find((entry) => entry.template.id === templateId)?.content ??
    null
  );
}

export function chordTemplate(
  templates: readonly Template[],
  templateId: string | undefined,
): ChordContent | null {
  if (!templateId) return null;
  return (
    chordTemplates([...templates]).find((entry) => entry.template.id === templateId)?.content ??
    null
  );
}

export function builderOffer(
  kind: string,
  melody: LickContent | null,
  chord: ChordContent | null,
): BuilderOffer {
  if (kind === "chord_builder") return "chord";
  if (kind === "arpeggio" && chord) return "chord";
  if (CHORD_KINDS.has(kind)) return chord ? "chord" : null;
  if (MELODY_KINDS.has(kind) && hasFixedMelody(melody)) return "adapt";
  if (PLAN_KINDS.has(kind) && !hasFixedMelody(melody)) return "plan";
  return null;
}

/** Resolves the builder tab linked by an exercise; links that do not fit the kind are ignored. */
export function exerciseBuilder(
  templates: readonly Template[],
  kind: string,
  templateId: string | undefined,
): { offer: BuilderOffer; melody: LickContent | null; chord: ChordContent | null } {
  const melody =
    MELODY_KINDS.has(kind) || kind === "arpeggio" ? melodyTemplate(templates, templateId) : null;
  const chord =
    CHORD_KINDS.has(kind) || kind === "arpeggio" ? chordTemplate(templates, templateId) : null;
  return { offer: builderOffer(kind, melody, chord), melody, chord };
}
