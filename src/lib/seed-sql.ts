/**
 * Builds seed.sql from the bundled exercise catalog and the starter progressions.
 * The app still reads those catalogs; this file only keeps the SQL seed in sync.
 */
import { bundledExercises } from "@/lib/bundled-exercises";
import { sortExercises, type ExerciseRecord, type ExerciseRules } from "@/lib/exercise-catalog";
import {
  SEED_CHORDS,
  SEED_LICKS,
  SEED_PROGRESSIONS,
  SEED_SOLOS,
  SEED_TEMPLATES,
} from "@/music/core/seed-templates";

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
  "templateId",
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

function templateValues(seed: {
  id: string;
  type: string;
  title: string;
  description: string;
  difficulty: number;
  content: unknown;
  sort_order?: number;
}): string {
  return [
    sqlString(seed.id),
    sqlString(seed.type),
    sqlString(seed.title),
    sqlString(seed.description),
    String(seed.difficulty),
    sqlJson(seed.content),
    "true",
    sqlString("published"),
    String(seed.sort_order ?? 0),
  ].join(", ");
}

const BUILDER_SCHEMA_SQL = `-- Builder templates: lick, solo and chord on public.templates.
-- Safe to re-run. Does not edit supabase/migrations; apply this block in the SQL editor.

alter table public.templates drop constraint if exists templates_type_check;
alter table public.templates
  add constraint templates_type_check
  check (type in ('progression','lick','phrasing','target_note','strumming','solo','chord'));

alter table public.templates add column if not exists status text not null default 'published';
alter table public.templates add column if not exists sort_order integer not null default 0;

grant select on public.templates to anon, authenticated;
grant insert, update, delete on public.templates to authenticated;
grant all on public.templates to service_role;

alter table public.templates enable row level security;

drop policy if exists "Signed-in users read public templates" on public.templates;
drop policy if exists "Users read published templates" on public.templates;
drop policy if exists "Admins read all templates" on public.templates;
drop policy if exists "Admins insert templates" on public.templates;
drop policy if exists "Admins update templates" on public.templates;
drop policy if exists "Admins delete templates" on public.templates;

create policy "Users read published templates"
  on public.templates for select
  to anon, authenticated
  using (
    is_public = true
    and coalesce(status, 'published') = 'published'
  );

create policy "Admins read all templates"
  on public.templates for select
  to authenticated
  using (public.is_admin());

create policy "Admins insert templates"
  on public.templates for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins update templates"
  on public.templates for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins delete templates"
  on public.templates for delete
  to authenticated
  using (public.is_admin());
`;

/** Deterministic seed SQL for exercises, the profile switch and published progressions. */
export function generateSeedSql(): string {
  const exercises = sortExercises(bundledExercises());
  const exerciseRows = exercises.map((exercise) => `(${exerciseValues(exercise)})`).join(",\n");
  const progressionRows = SEED_PROGRESSIONS.map((seed) => `(${templateValues(seed)})`).join(",\n");
  const builderSeeds = SEED_TEMPLATES.filter(
    (seed) => seed.type === "lick" || seed.type === "solo" || seed.type === "chord",
  );
  const builderRows = builderSeeds.map((seed) => `(${templateValues(seed)})`).join(",\n");
  const progressionCount = SEED_PROGRESSIONS.length;
  const lickCount = SEED_LICKS.length;
  const soloCount = SEED_SOLOS.length;
  const chordCount = SEED_CHORDS.length;

  return `-- Seed the published exercise categories, the optional profile switch,
-- the published chord progressions and the builder templates.
-- Generated from the bundled exercise catalog, SEED_PROGRESSIONS and builder seeds.
-- Safe to re-run: existing slugs and template ids are updated, missing rows are inserted.

${BUILDER_SCHEMA_SQL}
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

-- ${lickCount} Licks, ${soloCount} Solos und ${chordCount} Akkorde für den Builder.
insert into public.templates (id, type, title, description, difficulty, content, is_public, status, sort_order) values
${builderRows}
on conflict (id) do update set type=excluded.type, title=excluded.title, description=excluded.description, difficulty=excluded.difficulty, content=excluded.content, is_public=excluded.is_public, status=excluded.status, sort_order=excluded.sort_order;

select type, count(*) from public.templates where type in ('lick','solo','chord') and status = 'published' group by 1 order by 1;

-- Editable page texts. Public read, admin write.
create table if not exists public.page_contents (
  page text primary key,
  document jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
grant select on public.page_contents to anon, authenticated;
grant insert, update, delete on public.page_contents to authenticated;
grant all on public.page_contents to service_role;
alter table public.page_contents enable row level security;
drop policy if exists "Users read page contents" on public.page_contents;
drop policy if exists "Admins write page contents" on public.page_contents;
create policy "Users read page contents"
  on public.page_contents for select
  to anon, authenticated
  using (true);
create policy "Admins write page contents"
  on public.page_contents for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
`;
}
