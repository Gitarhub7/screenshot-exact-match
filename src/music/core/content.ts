/**
 * Structured JSON content of templates and repertoire items, with validation.
 * Everything is stored as scale degrees and events, never as tabs in one key.
 */
import { z } from "zod";
import {
  CHORD_QUALITY_IDS,
  INTERVAL_NAMES,
  SCALE_IDS,
  type ChordQuality,
  type IntervalName,
  type Mode,
  type ScaleId,
} from "./theory";
import type { Articulation, ProgressionContent } from "./progression";

const intervalSchema = z.custom<IntervalName>(
  (value) => typeof value === "string" && (INTERVAL_NAMES as string[]).includes(value),
);
const qualitySchema = z.custom<ChordQuality>(
  (value) => typeof value === "string" && (CHORD_QUALITY_IDS as string[]).includes(value),
);
const scaleSchema = z.custom<ScaleId>(
  (value) => typeof value === "string" && (SCALE_IDS as string[]).includes(value),
);
const modeSchema = z.custom<Mode>((value) => value === "major" || value === "minor");
const articulationSchema = z.custom<Articulation>(
  (value) =>
    typeof value === "string" && ["bend", "slide", "hammer", "pull", "vibrato"].includes(value),
);

const chordSpecSchema = z.object({ root: intervalSchema, quality: qualitySchema });

export const progressionContentSchema = z.object({
  mode: modeSchema,
  chords: z.array(chordSpecSchema).min(1).max(16),
});

/** One event of a lick template. A rest has no degree. */
export interface LickEvent {
  start: number;
  duration: number;
  degree?: IntervalName;
  octave?: number;
  articulation?: Articulation;
  bendSemitones?: number;
  target?: boolean;
}

export interface LickContent {
  mode: Mode;
  scale: ScaleId;
  beats: number;
  events: LickEvent[];
}

export const lickContentSchema = z.object({
  mode: modeSchema,
  scale: scaleSchema,
  beats: z.number().positive(),
  events: z
    .array(
      z.object({
        start: z.number().min(0),
        duration: z.number().positive(),
        degree: intervalSchema.optional(),
        octave: z.number().int().optional(),
        articulation: articulationSchema.optional(),
        bendSemitones: z.number().optional(),
        target: z.boolean().optional(),
      }),
    )
    .min(1),
});

export interface ExerciseContent {
  /** Target-note exercises: which chord tone to land on. */
  tone?: "root" | "third" | "fifth" | "seventh";
  /** Phrasing exercises: how many different notes are allowed. */
  maxNotes?: number;
  steps: string[];
}

export const exerciseContentSchema = z.object({
  tone: z.enum(["root", "third", "fifth", "seventh"]).optional(),
  maxNotes: z.number().int().positive().optional(),
  steps: z.array(z.string()).min(1),
});

export function parseProgressionContent(value: unknown): ProgressionContent | null {
  const result = progressionContentSchema.safeParse(value);
  return result.success ? (result.data as ProgressionContent) : null;
}

export function parseLickContent(value: unknown): LickContent | null {
  const result = lickContentSchema.safeParse(value);
  return result.success ? (result.data as LickContent) : null;
}

export function parseExerciseContent(value: unknown): ExerciseContent | null {
  const result = exerciseContentSchema.safeParse(value);
  return result.success ? (result.data as ExerciseContent) : null;
}

export type TemplateType = "progression" | "lick" | "phrasing" | "target_note" | "strumming";
