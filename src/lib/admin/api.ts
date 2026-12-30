/** Admin data access through the signed-in user's client. RLS decides what may be written. */
import { queryOptions } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Json, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import {
  type BuilderForm,
  type BuilderItem,
  builderFromRow,
  contentJson,
} from "@/lib/admin/builder";
import {
  type ExerciseForm,
  type ExerciseItem,
  type ProgressionForm,
  type ProgressionItem,
  mergeBundledExercises,
  progressionContent,
  progressionsFromRows,
  rulesContent,
  toInt,
  uniqueSlug,
} from "@/lib/admin/model";
import {
  bundledTemplates,
  mergeBundledBuilderTemplates,
  mergeBundledProgressions,
} from "@/lib/bundled-templates";
import { errorMessage } from "@/lib/data";
import {
  type ContentStatus,
  type ManagedTemplate,
  hasPublishingColumns,
} from "@/lib/template-status";
import {
  BUILDER_TEMPLATE_TYPES,
  isBuilderTemplateType,
  isProgressionTemplateType,
} from "@/music/core/content";

export const ADMIN_QUERY_KEY = ["admin"] as const;

const NO_PERMISSION =
  "Keine Änderung gespeichert. Die Datenbank erlaubt diesem Konto das Schreiben nicht, oder der Eintrag existiert nicht mehr.";

export function adminErrorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === "23505") return "Dieser Slug oder diese ID ist bereits vergeben.";
  if (code === "42501") return NO_PERMISSION;
  if (code === "23514") return `Die Datenbank lehnt einen Wert ab: ${errorMessage(error)}`;
  if (code === "PGRST204" || code === "42703") {
    return "In der Datenbank fehlen Spalten für den Adminbereich. Bitte das vorbereitete SQL ausführen.";
  }
  return errorMessage(error);
}

function expectOne<T>(result: { data: T[] | null; error: unknown }): T {
  if (result.error) throw result.error;
  const row = result.data?.[0];
  if (!row) throw new Error(NO_PERMISSION);
  return row;
}

// The generated types do not know `status` and `sort_order` yet.
const templates = () => (supabase as unknown as SupabaseClient).from("templates");

export interface ProgressionList {
  items: ProgressionItem[];
  /** False until the publishing columns exist. */
  writable: boolean;
}

export const adminProgressionsQuery = queryOptions({
  queryKey: [...ADMIN_QUERY_KEY, "progressions"],
  queryFn: async (): Promise<ProgressionList> => {
    const { data, error } = await supabase
      .from("templates")
      .select("*")
      .eq("type", "progression")
      .order("difficulty")
      .order("id");
    if (error) throw error;
    const stored = (data as ManagedTemplate[]).filter((row) => isProgressionTemplateType(row.type));
    const rows = mergeBundledProgressions(stored);
    let writable = stored[0] ? hasPublishingColumns(stored[0]) : false;
    if (stored.length === 0) {
      const probe = await templates().select("status, sort_order").limit(1);
      writable = !probe.error;
    }
    return { items: progressionsFromRows(rows), writable };
  },
});

/** Stores missing bundled progressions first, so one write cannot hide the rest of the catalog. */
async function storeBundledProgressions() {
  const { data, error } = await templates().select("id").eq("type", "progression");
  if (error) throw error;
  const known = new Set((data ?? []).map((row: { id: string }) => row.id));
  const missing = bundledTemplates()
    .filter((template) => template.type === "progression" && !known.has(template.id))
    .map((template) => ({
      id: template.id,
      type: "progression" as const,
      title: template.title,
      description: template.description,
      difficulty: template.difficulty,
      content: template.content,
      is_public: true,
      status: "published",
      sort_order: template.sort_order,
    }));
  if (missing.length === 0) return;
  const stored = await templates().upsert(missing, { onConflict: "id", ignoreDuplicates: true });
  if (stored.error) throw stored.error;
}

export async function saveProgression(form: ProgressionForm, status: ContentStatus) {
  await storeBundledProgressions();
  const content = progressionContent(form);
  if (!content) throw new Error("Die Formel ist ungültig.");
  const values = {
    title: form.title.trim(),
    description: form.description.trim(),
    difficulty: toInt(form.level),
    sort_order: toInt(form.sortOrder),
    status,
    is_public: status === "published",
    content,
  };
  const request = form.originalId
    ? templates().update(values).eq("id", form.originalId).eq("type", "progression")
    : templates().insert({ ...values, id: form.id.trim().toLowerCase(), type: "progression" });
  expectOne<unknown>(await request.select("id"));
}

export async function setProgressionStatus(id: string, status: ContentStatus) {
  await storeBundledProgressions();
  expectOne<unknown>(
    await templates()
      .update({ status, is_public: status === "published" })
      .eq("id", id)
      .eq("type", "progression")
      .select("id"),
  );
}

export async function deleteProgression(id: string) {
  await storeBundledProgressions();
  expectOne<unknown>(
    await templates().delete().eq("id", id).eq("type", "progression").select("id"),
  );
}

export const adminBuilderQuery = queryOptions({
  queryKey: [...ADMIN_QUERY_KEY, "builder"],
  queryFn: async (): Promise<{ items: BuilderItem[]; writable: boolean }> => {
    const { data, error } = await templates()
      .select("*")
      .in("type", [...BUILDER_TEMPLATE_TYPES])
      .order("difficulty")
      .order("id");
    if (error) throw error;
    const stored = ((data ?? []) as ManagedTemplate[]).filter((row) =>
      isBuilderTemplateType(row.type),
    );
    const merged = mergeBundledBuilderTemplates(stored);
    const items = merged
      .map(builderFromRow)
      .filter((item): item is BuilderItem => item !== null);
    let writable = stored[0] ? hasPublishingColumns(stored[0]) : false;
    if (stored.length === 0) {
      const probe = await templates().select("status, sort_order").limit(1);
      writable = !probe.error;
    }
    return { items, writable };
  },
});

async function storeBundledBuilder() {
  const { data, error } = await templates().select("id").in("type", [...BUILDER_TEMPLATE_TYPES]);
  if (error) throw error;
  const known = new Set((data ?? []).map((row: { id: string }) => row.id));
  const missing = bundledTemplates()
    .filter(
      (template) =>
        isBuilderTemplateType(template.type) &&
        !known.has(template.id),
    )
    .map((template) => ({
      id: template.id,
      type: template.type,
      title: template.title,
      description: template.description,
      difficulty: template.difficulty,
      content: template.content,
      is_public: true,
      status: "published",
      sort_order: template.sort_order,
    }));
  if (missing.length === 0) return;
  const stored = await templates().upsert(missing, { onConflict: "id", ignoreDuplicates: true });
  if (stored.error) throw stored.error;
}

export async function saveBuilder(form: BuilderForm, status: ContentStatus) {
  if (!isBuilderTemplateType(form.type)) {
    throw new Error("Im Builder lassen sich nur Licks, Solos und Akkorde speichern.");
  }
  await storeBundledBuilder();
  const values = {
    title: form.title.trim(),
    description: form.description.trim(),
    difficulty: toInt(form.level),
    sort_order: toInt(form.sortOrder),
    status,
    is_public: status === "published",
    content: contentJson(form),
    type: form.type,
  };
  const request = form.originalId
    ? templates().update(values).eq("id", form.originalId).in("type", [...BUILDER_TEMPLATE_TYPES])
    : templates().insert({ ...values, id: form.id.trim().toLowerCase() });
  expectOne<unknown>(await request.select("id"));
}

export async function setBuilderStatus(id: string, status: ContentStatus) {
  await storeBundledBuilder();
  expectOne<unknown>(
    await templates()
      .update({ status, is_public: status === "published" })
      .eq("id", id)
      .in("type", [...BUILDER_TEMPLATE_TYPES])
      .select("id"),
  );
}

export async function deleteBuilder(id: string) {
  await storeBundledBuilder();
  expectOne<unknown>(
    await templates().delete().eq("id", id).in("type", [...BUILDER_TEMPLATE_TYPES]).select("id"),
  );
}

export const adminExercisesQuery = queryOptions({
  queryKey: [...ADMIN_QUERY_KEY, "exercises"],
  queryFn: async (): Promise<ExerciseItem[]> => {
    const { data, error } = await supabase
      .from("exercises")
      .select("*")
      .order("level")
      .order("sort_order")
      .order("slug");
    if (error) throw error;
    return mergeBundledExercises(data);
  },
});

/** Stores missing bundled exercises first, so one write cannot hide the rest of the catalog. */
async function storeBundled(items: readonly ExerciseItem[]) {
  const missing: TablesInsert<"exercises">[] = items
    .filter((item) => item.bundledOnly)
    .map((item) => ({
      slug: item.slug,
      category: item.category,
      kind: item.kind,
      title: item.title,
      description: item.description,
      instruction: item.instruction,
      steps: item.steps as NonNullable<Json>,
      level: item.level,
      sort_order: item.sortOrder,
      is_free: item.isFree,
      status: item.status,
      content: item.content as NonNullable<Json>,
    }));
  if (missing.length === 0) return;
  const { error } = await supabase
    .from("exercises")
    .upsert(missing, { onConflict: "slug", ignoreDuplicates: true });
  if (error) throw error;
}

export async function saveExercise(
  form: ExerciseForm,
  status: ContentStatus,
  items: readonly ExerciseItem[],
) {
  await storeBundled(items);
  const values = {
    category: form.category,
    kind: form.kind,
    title: form.title.trim(),
    description: form.description.trim(),
    instruction: form.instruction.trim(),
    steps: form.steps.map((step) => step.trim()),
    level: toInt(form.level),
    sort_order: toInt(form.sortOrder),
    is_free: form.isFree,
    status,
    content: rulesContent(form),
  } satisfies TablesUpdate<"exercises">;
  const table = supabase.from("exercises");
  // The slug keys user progress and is never part of an update.
  const request = form.originalSlug
    ? table
        .update({ ...values, updated_at: new Date().toISOString() })
        .eq("slug", form.originalSlug)
    : table.insert({ ...values, slug: uniqueSlug(form.title, items) });
  expectOne(await request.select("slug"));
}

export async function setExerciseStatus(
  slug: string,
  status: ContentStatus,
  items: readonly ExerciseItem[],
) {
  await storeBundled(items);
  expectOne(
    await supabase
      .from("exercises")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("slug", slug)
      .select("slug"),
  );
}

export async function deleteExercise(slug: string) {
  expectOne(await supabase.from("exercises").delete().eq("slug", slug).select("slug"));
}
