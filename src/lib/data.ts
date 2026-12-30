/** Browser-side data access. Row Level Security limits every query to the signed-in user. */
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { bundledTemplates, mergeBundledProgressions } from "@/lib/bundled-templates";
import {
  resolvePublishedExercises,
  type ExerciseRecord,
  type ExerciseRow,
} from "@/lib/exercise-catalog";
import {
  DEFAULT_LOOP_SETTINGS,
  hasStoredLoopSettings,
  loopSettingsFromProfile,
  loopSettingsPatch,
  readLoopSettings,
  sameLoopSettings,
  type LoopSettings,
} from "@/lib/loop-settings";
import { publicTemplates } from "@/lib/template-status";

export type Profile = Tables<"profiles">;
export type Template = Tables<"templates">;
export type PracticeSession = Tables<"practice_sessions">;
export type SkillStat = Tables<"skill_stats">;
export type Exercise = Tables<"exercises">;

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Nicht angemeldet");
  return data.user.id;
}

async function importLocalLoopSettings(profile: Profile): Promise<Profile> {
  if (!hasStoredLoopSettings(profile.id)) return profile;
  const remote = loopSettingsFromProfile(profile);
  if (!sameLoopSettings(remote, DEFAULT_LOOP_SETTINGS)) return profile;
  const local = readLoopSettings(profile.id);
  if (sameLoopSettings(local, DEFAULT_LOOP_SETTINGS)) return profile;
  const updated = await supabase
    .from("profiles")
    .update(loopSettingsPatch(local))
    .eq("id", profile.id)
    .select("*")
    .single();
  if (updated.error || !updated.data) return profile;
  return updated.data;
}

async function loadProfile(id: string): Promise<Profile> {
  const existing = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return importLocalLoopSettings(existing.data);
  const created = await supabase
    .from("profiles")
    .insert({ id, note_naming: "international" })
    .select("*")
    .single();
  if (created.error) throw created.error;
  return importLocalLoopSettings(created.data);
}

export function profileLoopSettings(profile: Profile | null | undefined): LoopSettings {
  return profile ? loopSettingsFromProfile(profile) : readLoopSettings("guest");
}

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async (): Promise<Profile> => loadProfile(await currentUserId()),
  staleTime: 60_000,
});

export const optionalProfileQuery = queryOptions({
  queryKey: ["profile", "optional"],
  queryFn: async (): Promise<Profile | null> => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return loadProfile(data.user.id);
  },
  staleTime: 60_000,
});

export const authUserQuery = queryOptions({
  queryKey: ["auth-user"],
  queryFn: async () => {
    const { data } = await supabase.auth.getSession();
    return data.session?.user ?? null;
  },
  staleTime: 30_000,
});

export async function updateProfile(patch: TablesUpdate<"profiles">): Promise<Profile> {
  const id = await currentUserId();
  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export const templatesQuery = queryOptions({
  queryKey: ["templates"],
  queryFn: async (): Promise<Template[]> => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return loadGuestTemplates();
    const { data, error } = await supabase
      .from("templates")
      .select("*")
      .order("type")
      .order("difficulty")
      .order("id");
    if (error) throw error;
    // Admins can read drafts too; practice pages only ever show published rows.
    return data.length > 0 ? publicTemplates(mergeBundledProgressions(data)) : bundledTemplates();
  },
  staleTime: 10 * 60_000,
});

/** Guests get centrally published progressions when RLS allows it, otherwise the bundled set. */
async function loadGuestTemplates(): Promise<Template[]> {
  const bundled = bundledTemplates();
  try {
    const { data, error } = await withTimeout(
      Promise.resolve(
        supabase
          .from("templates")
          .select("*")
          .in("type", ["progression", "lick", "solo", "chord"])
          .order("difficulty")
          .order("id"),
      ),
      EXERCISE_LOAD_TIMEOUT_MS,
    );
    if (error || !data) return bundled;
    const published = publicTemplates(mergeBundledProgressions(data));
    if (published.length === 0) return bundled;
    return [
      ...published,
      ...bundled.filter(
        (template) =>
          template.type !== "progression" &&
          !published.some((row) => row.id === template.id),
      ),
    ];
  } catch {
    return bundled;
  }
}

const EXERCISE_LOAD_TIMEOUT_MS = 4000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Zeitüberschreitung")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function loadPublishedExerciseRows(): Promise<{
  rows: ExerciseRow[] | null;
  failed: boolean;
}> {
  try {
    const { data, error } = await withTimeout(
      Promise.resolve(
        supabase
          .from("exercises")
          .select("*")
          .eq("status", "published")
          .order("level")
          .order("sort_order")
          .order("slug"),
      ),
      EXERCISE_LOAD_TIMEOUT_MS,
    );
    if (error) return { rows: null, failed: true };
    return { rows: data, failed: false };
  } catch {
    return { rows: null, failed: true };
  }
}

/** Published exercises, sorted by level and sort_order. Falls back when the table is missing or empty. */
export async function loadPublishedExercises(): Promise<ExerciseRecord[]> {
  const result = await loadPublishedExerciseRows();
  return resolvePublishedExercises(result.rows, result.failed);
}

export const exercisesQuery = queryOptions({
  queryKey: ["exercises"],
  queryFn: loadPublishedExercises,
  staleTime: 10 * 60_000,
});

export const sessionsQuery = queryOptions({
  queryKey: ["sessions"],
  queryFn: async (): Promise<PracticeSession[]> => {
    const { data, error } = await supabase
      .from("practice_sessions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return data;
  },
});

export async function logPracticeSession(
  session: Omit<TablesInsert<"practice_sessions">, "user_id">,
): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from("practice_sessions").insert(session);
  if (error) throw error;
  // Simple progress counter per key; failures here must not lose the session.
  const existing = await supabase
    .from("skill_stats")
    .select("id, score")
    .eq("user_id", userId)
    .eq("dimension", "key")
    .eq("dimension_value", session.key)
    .maybeSingle();
  if (existing.data) {
    await supabase
      .from("skill_stats")
      .update({ score: existing.data.score + 1 })
      .eq("id", existing.data.id);
  } else if (!existing.error) {
    await supabase
      .from("skill_stats")
      .insert({ dimension: "key", dimension_value: session.key, score: 1 });
  }
}

export const skillStatsQuery = queryOptions({
  queryKey: ["skill-stats"],
  queryFn: async (): Promise<SkillStat[]> => {
    const { data, error } = await supabase
      .from("skill_stats")
      .select("*")
      .order("score", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error && "message" in error) return String(error.message);
  return "Unbekannter Fehler";
}

/** Counts a completed exercise in the user's progress stats. */
export async function bumpSkillStat(
  dimension: "key" | "position" | "technique" | "target_note",
  value: string,
): Promise<void> {
  const userId = await currentUserId();
  const existing = await supabase
    .from("skill_stats")
    .select("id, score")
    .eq("user_id", userId)
    .eq("dimension", dimension)
    .eq("dimension_value", value)
    .maybeSingle();
  if (existing.error) throw existing.error;
  const result = existing.data
    ? await supabase
        .from("skill_stats")
        .update({ score: existing.data.score + 1 })
        .eq("id", existing.data.id)
    : await supabase.from("skill_stats").insert({ dimension, dimension_value: value, score: 1 });
  if (result.error) throw result.error;
}
