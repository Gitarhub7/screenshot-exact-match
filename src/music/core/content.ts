/**
 * Structured JSON content of templates, with validation.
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
import {
  isArticulation,
  METER_IDS,
  type Articulation,
  type Meter,
  type ProgressionContent,
} from "./progression";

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
const articulationSchema = z.custom<Articulation>((value) => isArticulation(value));
const meterSchema = z.custom<Meter>(
  (value) => typeof value === "string" && (METER_IDS as string[]).includes(value),
);

const fretSchema = z.union([z.number().int().min(0).max(24), z.null()]);
const ownBeatsSchema = z.union([
  z.literal(4),
  z.literal(3),
  z.literal(2),
  z.literal(1),
  z.literal(0.5),
]);
const chordSpecSchema = z.object({
  root: intervalSchema,
  quality: qualitySchema,
  beats: ownBeatsSchema.optional(),
  position: z.number().int().min(0).max(24).optional(),
  frets: z.array(fretSchema).length(6).optional(),
  typeLabel: z.string().optional(),
});

export const progressionContentSchema = z.object({
  mode: modeSchema,
  chords: z.array(chordSpecSchema).min(1).max(16),
  own: z.boolean().optional(),
  originalKey: z.string().optional(),
  meter: meterSchema.optional(),
});

/** One event of a lick or solo template. A rest has no degree. */
export interface LickEvent {
  start: number;
  duration: number;
  degree?: IntervalName;
  octave?: number;
  /** Optional original fingering; ignored after a key change if the pitch no longer matches. */
  string?: number;
  fret?: number;
  articulation?: Articulation;
  bendSemitones?: number;
  target?: boolean;
}

export interface LickContent {
  mode: Mode;
  scale: ScaleId;
  beats: number;
  events: LickEvent[];
  bars?: number;
  meter?: Meter;
  bpmMin?: number;
  bpmMax?: number;
  originalKey?: string;
  transposable?: boolean;
  targetTone?: IntervalName;
  position?: number;
  maxFret?: number;
  guitarType?: "western" | "electric";
  techniques?: string[];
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
        string: z.number().int().min(0).max(5).optional(),
        fret: z.number().int().min(0).max(24).optional(),
        articulation: articulationSchema.optional(),
        bendSemitones: z.number().optional(),
        target: z.boolean().optional(),
      }),
    )
    .min(1),
  bars: z.number().int().positive().optional(),
  meter: meterSchema.optional(),
  bpmMin: z.number().optional(),
  bpmMax: z.number().optional(),
  originalKey: z.string().optional(),
  transposable: z.boolean().optional(),
  targetTone: intervalSchema.optional(),
  position: z.number().int().min(0).max(24).optional(),
  maxFret: z.number().int().min(12).max(24).optional(),
  guitarType: z.enum(["western", "electric"]).optional(),
  techniques: z.array(z.string()).optional(),
});

/** A chord shape stored as frets in the original key, plus the intended chord. */
export interface ChordContent {
  mode: Mode;
  quality: ChordQuality;
  /** Scale degree of the chord root relative to the original key. */
  root: IntervalName;
  frets: (number | null)[];
  originalKey?: string;
  transposable?: boolean;
  position?: number;
  maxFret?: number;
  guitarType?: "western" | "electric";
  techniques?: string[];
  allowInversion?: boolean;
  /** Free recognition label for a custom composition chord. Absent on older saves. */
  typeLabel?: string;
}

export const chordContentSchema = z.object({
  mode: modeSchema,
  quality: qualitySchema,
  root: intervalSchema,
  frets: z.array(z.union([z.number().int().min(0).max(24), z.null()])).length(6),
  originalKey: z.string().optional(),
  transposable: z.boolean().optional(),
  position: z.number().int().min(0).max(24).optional(),
  maxFret: z.number().int().min(12).max(24).optional(),
  guitarType: z.enum(["western", "electric"]).optional(),
  techniques: z.array(z.string()).optional(),
  allowInversion: z.boolean().optional(),
  typeLabel: z.string().optional(),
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

export function parseChordContent(value: unknown): ChordContent | null {
  const result = chordContentSchema.safeParse(value);
  return result.success ? (result.data as ChordContent) : null;
}

export function lickNoteCount(content: LickContent): number {
  return content.events.filter((event) => event.degree).length;
}

export function parseExerciseContent(value: unknown): ExerciseContent | null {
  const result = exerciseContentSchema.safeParse(value);
  return result.success ? (result.data as ExerciseContent) : null;
}

export type TemplateType =
  | "progression"
  | "lick"
  | "solo"
  | "chord"
  | "phrasing"
  | "target_note"
  | "strumming";

export const BUILDER_TEMPLATE_TYPES = ["lick", "solo", "chord"] as const;
export type BuilderTemplateType = (typeof BUILDER_TEMPLATE_TYPES)[number];

export function isBuilderTemplateType(value: string): value is BuilderTemplateType {
  return (BUILDER_TEMPLATE_TYPES as readonly string[]).includes(value);
}

export function isProgressionTemplateType(value: string): value is "progression" {
  return value === "progression";
}
