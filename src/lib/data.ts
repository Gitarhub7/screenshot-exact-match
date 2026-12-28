/** Browser-side data access. Row Level Security limits every query to the signed-in user. */
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { bundledTemplates } from "@/lib/bundled-templates";

export type Profile = Tables<"profiles">;
export type Template = Tables<"templates">;
export type RepertoireItem = Tables<"repertoire_items">;
export type PracticeSession = Tables<"practice_sessions">;
export type SkillStat = Tables<"skill_stats">;

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Nicht angemeldet");
  return data.user.id;
}

async function loadProfile(id: string): Promise<Profile> {
  const existing = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data;
  const created = await supabase
    .from("profiles")
    .insert({ id, note_naming: "international" })
    .select("*")
    .single();
  if (created.error) throw created.error;
  return created.data;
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
    const { data } = await supabase.auth.getUser();
    return data.user;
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
    if (!auth.user) return bundledTemplates();
    const { data, error } = await supabase
      .from("templates")
      .select("*")
      .order("type")
      .order("difficulty")
      .order("id");
    if (error) throw error;
    return data.length > 0 ? data : bundledTemplates();
  },
  staleTime: 10 * 60_000,
});

export const repertoireQuery = queryOptions({
  queryKey: ["repertoire"],
  queryFn: async (): Promise<RepertoireItem[]> => {
    const { data, error } = await supabase
      .from("repertoire_items")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const repertoireItemQuery = (id: string) =>
  queryOptions({
    queryKey: ["repertoire", id],
    queryFn: async (): Promise<RepertoireItem | null> => {
      const { data, error } = await supabase
        .from("repertoire_items")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export async function saveRepertoireItem(
  item: Omit<TablesInsert<"repertoire_items">, "user_id">,
): Promise<RepertoireItem> {
  const { data, error } = await supabase.from("repertoire_items").insert(item).select("*").single();
  if (error) throw error;
  return data;
}

export async function updateRepertoireItem(
  id: string,
  patch: TablesUpdate<"repertoire_items">,
): Promise<RepertoireItem> {
  const { data, error } = await supabase
    .from("repertoire_items")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteRepertoireItem(id: string): Promise<void> {
  const { error } = await supabase.from("repertoire_items").delete().eq("id", id);
  if (error) throw error;
}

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

export const asJson = (value: unknown): NonNullable<Json> => value as NonNullable<Json>;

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
