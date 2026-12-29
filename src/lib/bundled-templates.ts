import type { Json, Tables } from "@/integrations/supabase/types";
import { SEED_TEMPLATES } from "@/music/core/seed-templates";

type Template = Tables<"templates">;

/** Public starter templates shipped with the app, so guests can practice without reading private data. */
export function bundledTemplates(): Template[] {
  return SEED_TEMPLATES.map((seed) => ({
    id: seed.id,
    type: seed.type,
    title: seed.title,
    description: seed.description,
    difficulty: seed.difficulty,
    content: seed.content as unknown as NonNullable<Json>,
    is_public: true,
    status: "published",
    sort_order: 0,
    created_at: "",
  }));
}

export const DEFAULT_PROGRESSION_ID = "00000000-0000-4000-8000-000000000006";
export const DEFAULT_KEY_ID = "Am";
