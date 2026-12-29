/**
 * Builds seed.sql from the bundled exercise catalog and the starter progressions.
 * The app still reads those catalogs; this file only keeps the SQL seed in sync.
 */
import { bundledExercises } from "@/lib/bundled-exercises";
import { sortExercises, type ExerciseRecord, type ExerciseRules } from "@/lib/exercise-catalog";
import { SEED_PROGRESSIONS } from "@/music/core/seed-templates";

const CONTENT_KEYS = [
  "tone",
  "maxNotes",
  "scale",
  "mode",
  "position",
  "interval",
  "hint",
  "hideLabels",
  "direction",
  "defaultRootPc",
  "semitones",
  "intervalLabel",
  "chordQuality",
  "bars",
  "minBars",
  "metronome",
  "pattern",
] as const satisfies readonly (keyof ExerciseRules)[];

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function sqlJson(value: unknown): string {
  return `${sqlString(JSON.stringify(value))}::jsonb`;
}

function orderedContent(content: ExerciseRules): ExerciseRules {
  const ordered: ExerciseRules = {};
  for (const key of CONTENT_KEYS) {
    const value = content[key];
    if (value !== undefined) {
      (ordered as Record<string, unknown>)[key] = value;
    }
  }
  return ordered;
}

function exerciseValues(exercise: ExerciseRecord): string {
  return [
    sqlString(exercise.slug),
    sqlString(exercise.category),
    sqlString(exercise.kind),
    sqlString(exercise.title),
    sqlString(exercise.description),
    sqlString(exercise.instruction),
    sqlJson(exercise.steps),
    String(exercise.level),
    String(exercise.sort_order),
    exercise.is_free ? "true" : "false",
    sqlString(exercise.status),
    sqlJson(orderedContent(exercise.content)),
  ].join(",");
}

function progressionValues(seed: (typeof SEED_PROGRESSIONS)[number]): string {
  return [
    sqlString(seed.id),
    sqlString(seed.type),
    sqlString(seed.title),
    sqlString(seed.description),
    String(seed.difficulty),
    sqlJson(seed.content),
    "true",
    sqlString("published"),
    String(seed.sort_order),
  ].join(", ");
}

/** Deterministic seed SQL for exercises, the profile switch and published progressions. */
export function generateSeedSql(): string {
  const exercises = sortExercises(bundledExercises());
  const exerciseRows = exercises.map((exercise) => `(${exerciseValues(exercise)})`).join(",\n");
  const progressionRows = SEED_PROGRESSIONS.map((seed) => `(${progressionValues(seed)})`).join(",\n");
  const progressionCount = SEED_PROGRESSIONS.length;

  return `-- Seed the published exercise categories, the optional profile switch
-- and the published chord progressions.
-- Generated from the bundled exercise catalog and SEED_PROGRESSIONS.
-- Safe to re-run: existing slugs and template ids are updated, missing rows are inserted.

alter table public.profiles
  add column if not exists show_special_modes boolean not null default false;

insert into public.exercises (slug,category,kind,title,description,instruction,steps,level,sort_order,is_free,status,content) values
${exerciseRows}
on conflict (slug) do update set category=excluded.category, kind=excluded.kind, title=excluded.title, description=excluded.description, instruction=excluded.instruction, steps=excluded.steps, level=excluded.level, sort_order=excluded.sort_order, is_free=excluded.is_free, status=excluded.status, content=excluded.content, updated_at=now();

select category, count(*) from public.exercises where status = 'published' group by category order by category;

-- ${progressionCount} published chord progressions, ordered by sort_order.
-- Safe to re-run: existing ids are updated, missing rows are inserted.
insert into public.templates (id, type, title, description, difficulty, content, is_public, status, sort_order) values
${progressionRows}
on conflict (id) do update set type=excluded.type, title=excluded.title, description=excluded.description, difficulty=excluded.difficulty, content=excluded.content, is_public=excluded.is_public, status=excluded.status, sort_order=excluded.sort_order;

select content->>'mode' as mode, count(*) from public.templates where type = 'progression' and status = 'published' group by 1 order by 1;
`;
}
