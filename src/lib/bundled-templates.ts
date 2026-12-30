import type { Json, Tables } from "@/integrations/supabase/types";
import { publicTemplates, templateSortOrder, type ManagedTemplate } from "@/lib/template-status";
import { isBuilderTemplateType, isProgressionTemplateType } from "@/music/core/content";
import { SEED_TEMPLATES } from "@/music/core/seed-templates";

type Template = Tables<"templates">;

/** Public starter templates shipped with the app, so guests can practice without reading private data. */
export function bundledTemplates(): Template[] {
  return publicTemplates(
    SEED_TEMPLATES.map((seed) => ({
      id: seed.id,
      type: seed.type,
      title: seed.title,
      description: seed.description,
      difficulty: seed.difficulty,
      content: seed.content as unknown as NonNullable<Json>,
      is_public: true,
      status: "published",
      sort_order: seed.sort_order ?? 0,
      created_at: "",
    })),
  );
}

/**
 * Adds bundled templates of the accepted types that the table still lacks and
 * fills the old default sort_order 0 from the seed, so the catalog stays
 * complete before SQL runs.
 */
function mergeBundled<T extends ManagedTemplate>(
  rows: readonly T[],
  accepts: (type: string) => boolean,
): T[] {
  const bundled = bundledTemplates().filter((template) => accepts(template.type));
  const seeds = new Map(bundled.map((template) => [template.id, template]));
  const merged: T[] = rows.map((row) => {
    const seed = seeds.get(row.id);
    if (!seed || !accepts(row.type)) return row;
    if (templateSortOrder(row) === 0 && seed.sort_order > 0) {
      return { ...row, sort_order: seed.sort_order };
    }
    return row;
  });
  const known = new Set(rows.map((row) => row.id));
  for (const seed of bundled) {
    if (!known.has(seed.id)) merged.push(seed as unknown as T);
  }
  return merged;
}

/** Only chord progressions, completed with the bundled ones. */
export function mergeBundledProgressions<T extends ManagedTemplate>(rows: readonly T[]): T[] {
  return mergeBundled(
    rows.filter((row) => isProgressionTemplateType(row.type)),
    isProgressionTemplateType,
  );
}

/** Only saved builder tabs (lick, solo, chord), completed with the bundled ones. */
export function mergeBundledBuilderTemplates<T extends ManagedTemplate>(rows: readonly T[]): T[] {
  return mergeBundled(
    rows.filter((row) => isBuilderTemplateType(row.type)),
    isBuilderTemplateType,
  );
}

/** The full catalog for practice pages; callers pick their type through `@/lib/templates`. */
export function mergeBundledTemplates<T extends ManagedTemplate>(rows: readonly T[]): T[] {
  return mergeBundled(
    rows,
    (type) => isProgressionTemplateType(type) || isBuilderTemplateType(type),
  );
}

export const DEFAULT_PROGRESSION_ID = "00000000-0000-4000-8000-000000000006";
export const DEFAULT_KEY_ID = "Am";
