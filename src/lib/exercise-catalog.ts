import type { Tables } from "@/integrations/supabase/types";
import { bundledExercises } from "@/lib/bundled-exercises";
import type { FretboardExercise } from "@/lib/fretboard-exercises";
import type { ExerciseContent } from "@/music/core/content";
import {
  CHORD_QUALITY_IDS,
  INTERVAL_NAMES,
  SCALE_IDS,
  type ChordQuality,
  type IntervalName,
  type Mode,
  type ScaleId,
} from "@/music/core/theory";

export const EXERCISE_CATEGORIES = ["progression", "fretboard_scale", "fretboard_chord"] as const;

export const EXERCISE_KINDS = [
  "target_note",
  "phrasing",
  "strings",
  "scale",
  "random",
  "intervals",
  "chord_builder",
  "lick",
  "arpeggio",
  "solo",
  "free_improvisation",
  "rhythm",
  "call_response",
  "chord_tones",
  "transpose",
] as const;

export const EXERCISE_STATUSES = ["draft", "published", "archived"] as const;

export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];
export type ExerciseKind = (typeof EXERCISE_KINDS)[number];
export type ExerciseStatus = (typeof EXERCISE_STATUSES)[number];
export type ExerciseRow = Tables<"exercises">;

export const PROGRESSION_KINDS = [
  "target_note",
  "phrasing",
  "lick",
  "arpeggio",
  "solo",
  "free_improvisation",
  "call_response",
  "chord_tones",
  "transpose",
] as const satisfies readonly ExerciseKind[];

export const FRETBOARD_SCALE_KINDS = [
  "strings",
  "scale",
  "random",
  "intervals",
  "lick",
  "arpeggio",
  "free_improvisation",
  "call_response",
  "transpose",
] as const satisfies readonly ExerciseKind[];

export const FRETBOARD_CHORD_KINDS = [
  "chord_builder",
  "arpeggio",
  "rhythm",
] as const satisfies readonly ExerciseKind[];

export const GUIDED_FRETBOARD_KINDS = [
  "lick",
  "arpeggio",
  "free_improvisation",
  "call_response",
  "transpose",
  "rhythm",
  "chord_builder",
] as const satisfies readonly ExerciseKind[];

export interface ExerciseRecord {
  id: string;
  slug: string;
  category: ExerciseCategory;
  kind: ExerciseKind;
  title: string;
  description: string;
  instruction: string;
  steps: string[];
  level: number;
  sort_order: number;
  is_free: boolean;
  status: ExerciseStatus;
  content: ExerciseRules;
}

export interface ExerciseRules {
  tone?: ExerciseContent["tone"];
  maxNotes?: number;
  scale?: ScaleId;
  mode?: Mode;
  position?: number | null;
  interval?: IntervalName;
  hint?: string;
  hideLabels?: boolean;
  direction?: "up" | "down";
  defaultRootPc?: number;
  semitones?: number;
  intervalLabel?: string;
  chordQuality?: ChordQuality;
  bars?: number;
  minBars?: number;
  metronome?: boolean;
  pattern?: string;
  templateId?: string;
}

export interface RankedExercise {
  id: string;
  slug: string;
  title: string;
  description: string;
  instruction: string;
  steps: string[];
  level: number;
  sort_order: number;
  is_free: boolean;
  kind: (typeof PROGRESSION_KINDS)[number];
  content: ExerciseRules;
}

const CATEGORY_SET = new Set<string>(EXERCISE_CATEGORIES);
const KIND_SET = new Set<string>(EXERCISE_KINDS);
const STATUS_SET = new Set<string>(EXERCISE_STATUSES);
const TONES = new Set(["root", "third", "fifth", "seventh"]);
const PROGRESSION_KIND_SET = new Set<string>(PROGRESSION_KINDS);
const FRETBOARD_KIND_SET = new Set<string>([
  ...FRETBOARD_SCALE_KINDS,
  ...FRETBOARD_CHORD_KINDS,
]);

export function isExerciseCategory(value: string): value is ExerciseCategory {
  return CATEGORY_SET.has(value);
}

export function isExerciseKind(value: string): value is ExerciseKind {
  return KIND_SET.has(value);
}

export function isExerciseStatus(value: string): value is ExerciseStatus {
  return STATUS_SET.has(value);
}

export function isProgressionKind(value: string): value is RankedExercise["kind"] {
  return PROGRESSION_KIND_SET.has(value);
}

export function isFretboardKind(value: string): value is FretboardExercise["kind"] {
  return FRETBOARD_KIND_SET.has(value);
}

export function isGuidedFretboardKind(value: string): boolean {
  return (GUIDED_FRETBOARD_KINDS as readonly string[]).includes(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readSteps(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0);
}

function readRules(value: unknown): ExerciseRules {
  const record = asRecord(value);
  if (!record) return {};
  const rules: ExerciseRules = {};
  if (typeof record["tone"] === "string" && TONES.has(record["tone"])) {
    rules.tone = record["tone"] as ExerciseContent["tone"];
  }
  if (typeof record["maxNotes"] === "number" && Number.isInteger(record["maxNotes"])) {
    rules.maxNotes = record["maxNotes"];
  }
  if (typeof record["scale"] === "string" && (SCALE_IDS as string[]).includes(record["scale"])) {
    rules.scale = record["scale"] as ScaleId;
  }
  if (record["mode"] === "major" || record["mode"] === "minor") rules.mode = record["mode"];
  if (record["position"] === null) rules.position = null;
  else if (typeof record["position"] === "number") rules.position = record["position"];
  if (
    typeof record["interval"] === "string" &&
    (INTERVAL_NAMES as string[]).includes(record["interval"])
  ) {
    rules.interval = record["interval"] as IntervalName;
  }
  if (typeof record["hint"] === "string") rules.hint = record["hint"];
  if (typeof record["hideLabels"] === "boolean") rules.hideLabels = record["hideLabels"];
  if (record["direction"] === "up" || record["direction"] === "down") {
    rules.direction = record["direction"];
  }
  if (typeof record["defaultRootPc"] === "number") rules.defaultRootPc = record["defaultRootPc"];
  if (typeof record["semitones"] === "number") rules.semitones = record["semitones"];
  if (typeof record["intervalLabel"] === "string") rules.intervalLabel = record["intervalLabel"];
  if (
    typeof record["chordQuality"] === "string" &&
    (CHORD_QUALITY_IDS as string[]).includes(record["chordQuality"])
  ) {
    rules.chordQuality = record["chordQuality"] as ChordQuality;
  }
  if (typeof record["bars"] === "number" && Number.isInteger(record["bars"])) {
    rules.bars = record["bars"];
  }
  if (typeof record["minBars"] === "number" && Number.isInteger(record["minBars"])) {
    rules.minBars = record["minBars"];
  }
  if (typeof record["metronome"] === "boolean") rules.metronome = record["metronome"];
  if (typeof record["pattern"] === "string") rules.pattern = record["pattern"];
  if (typeof record["templateId"] === "string" && record["templateId"].trim()) {
    rules.templateId = record["templateId"].trim();
  }
  return rules;
}

export function parseExerciseRow(row: ExerciseRow | ExerciseRecord): ExerciseRecord | null {
  if (!isExerciseCategory(row.category) || !isExerciseKind(row.kind) || !isExerciseStatus(row.status)) {
    return null;
  }
  const slug = row.slug.trim();
  if (!slug) return null;
  const level = Math.min(10, Math.max(1, Math.round(row.level)));
  return {
    id: slug,
    slug,
    category: row.category,
    kind: row.kind,
    title: row.title,
    description: row.description,
    instruction: row.instruction,
    steps: readSteps(row.steps),
    level,
    sort_order: row.sort_order,
    is_free: row.is_free,
    status: row.status,
    content: readRules(row.content),
  };
}

export function parseExerciseRows(rows: readonly (ExerciseRow | ExerciseRecord)[]): ExerciseRecord[] {
  const parsed: ExerciseRecord[] = [];
  for (const row of rows) {
    const exercise = parseExerciseRow(row);
    if (exercise) parsed.push(exercise);
  }
  return parsed;
}

export function sortExercises<T extends { level: number; sort_order: number; slug: string }>(
  exercises: readonly T[],
): T[] {
  return [...exercises].sort(
    (left, right) =>
      left.level - right.level ||
      left.sort_order - right.sort_order ||
      left.slug.localeCompare(right.slug),
  );
}

export function publishedExercises(
  rows: readonly (ExerciseRow | ExerciseRecord)[],
  category?: ExerciseCategory,
): ExerciseRecord[] {
  return sortExercises(
    parseExerciseRows(rows).filter(
      (exercise) =>
        exercise.status === "published" && (category === undefined || exercise.category === category),
    ),
  );
}

export function exercisesForCategory(
  rows: readonly (ExerciseRow | ExerciseRecord)[],
  category: ExerciseCategory,
): ExerciseRecord[] {
  return publishedExercises(rows, category);
}

/**
 * Use remote published rows when the load succeeded; otherwise the bundled catalog.
 * Bundled exercises whose slug is missing from the table stay visible until they are stored.
 */
export function resolvePublishedExercises(
  remote: readonly ExerciseRow[] | null,
  failed: boolean,
): ExerciseRecord[] {
  const bundled = publishedExercises(bundledExercises());
  if (failed || remote === null) return bundled;
  const published = publishedExercises(remote);
  if (published.length === 0) return bundled;
  const bundledRows = parseExerciseRows(bundledExercises());
  const blocked = new Set(
    bundledRows.filter((exercise) => exercise.status !== "published").map((exercise) => exercise.slug),
  );
  const live = published.filter((exercise) => !blocked.has(exercise.slug));
  const known = new Set(remote.map((row) => row.slug));
  return sortExercises([...live, ...bundled.filter((exercise) => !known.has(exercise.slug))]);
}

export function rankProgressionExercises(
  rows: readonly (ExerciseRow | ExerciseRecord)[],
): RankedExercise[] {
  return exercisesForCategory(rows, "progression")
    .filter((exercise): exercise is ExerciseRecord & { kind: RankedExercise["kind"] } =>
      isProgressionKind(exercise.kind),
    )
    .map((exercise) => ({
      id: exercise.slug,
      slug: exercise.slug,
      title: exercise.title,
      description: exercise.description,
      instruction: exercise.instruction,
      steps: exercise.steps,
      level: exercise.level,
      sort_order: exercise.sort_order,
      is_free: exercise.is_free,
      kind: exercise.kind,
      content: exercise.content,
    }));
}

export function fretboardExercisesFromCatalog(
  rows: readonly (ExerciseRow | ExerciseRecord)[],
  category: "fretboard_scale" | "fretboard_chord",
): FretboardExercise[] {
  return exercisesForCategory(rows, category)
    .filter((exercise): exercise is ExerciseRecord & { kind: FretboardExercise["kind"] } =>
      isFretboardKind(exercise.kind),
    )
    .map((exercise) => {
      const mapped: FretboardExercise = {
        id: exercise.slug,
        level: exercise.level,
        sort_order: exercise.sort_order,
        title: exercise.title,
        instruction: exercise.instruction,
        steps: exercise.steps,
        kind: exercise.kind,
        is_free: exercise.is_free,
      };
      if (exercise.content.direction) mapped.direction = exercise.content.direction;
      if (exercise.content.mode) mapped.mode = exercise.content.mode;
      if (exercise.content.scale) mapped.scale = exercise.content.scale;
      if (exercise.content.position !== undefined) mapped.position = exercise.content.position;
      if (exercise.content.defaultRootPc !== undefined) {
        mapped.defaultRootPc = exercise.content.defaultRootPc;
      }
      if (exercise.content.interval) mapped.interval = exercise.content.interval;
      if (exercise.content.semitones !== undefined) mapped.semitones = exercise.content.semitones;
      if (exercise.content.intervalLabel) mapped.intervalLabel = exercise.content.intervalLabel;
      if (exercise.content.hideLabels !== undefined) mapped.hideLabels = exercise.content.hideLabels;
      if (exercise.content.hint) mapped.hint = exercise.content.hint;
      if (exercise.content.chordQuality) mapped.chordQuality = exercise.content.chordQuality;
      if (exercise.content.bars !== undefined) mapped.bars = exercise.content.bars;
      if (exercise.content.minBars !== undefined) mapped.minBars = exercise.content.minBars;
      if (exercise.content.metronome !== undefined) mapped.metronome = exercise.content.metronome;
      if (exercise.content.pattern) mapped.pattern = exercise.content.pattern;
      if (exercise.content.templateId) mapped.templateId = exercise.content.templateId;
      return mapped;
    });
}
