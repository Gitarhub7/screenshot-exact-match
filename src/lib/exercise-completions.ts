import { supabase } from "@/integrations/supabase/client";

export type CompletionKind = "practice" | "fretboard";

export function mergeCompletedIds(...groups: readonly (readonly string[])[]): string[] {
  return [...new Set(groups.flat().filter((id) => typeof id === "string" && id.length > 0))];
}

async function readRemoteCompletions(kind: CompletionKind): Promise<string[]> {
  const { data, error } = await supabase
    .from("exercise_completions")
    .select("exercise_id")
    .eq("kind", kind);
  if (error) throw error;
  return mergeCompletedIds((data ?? []).map((row) => row.exercise_id));
}

async function writeRemoteCompletions(
  userId: string,
  kind: CompletionKind,
  ids: string[],
): Promise<void> {
  const unique = mergeCompletedIds(ids);
  const existing = await readRemoteCompletions(kind);
  const missing = unique.filter((id) => !existing.includes(id));
  if (missing.length === 0) return;
  const { error } = await supabase.from("exercise_completions").insert(
    missing.map((exercise_id) => ({
      kind,
      exercise_id,
      user_id: userId,
    })),
  );
  if (error && !/duplicate|unique/i.test(error.message)) throw error;
}

export async function loadCompletions(
  userId: string | null,
  kind: CompletionKind,
  readLocal: () => string[],
  extras?: {
    readGuest?: () => string[];
    writeLocal?: (ids: string[]) => void;
    clearGuest?: () => void;
  },
): Promise<string[]> {
  const local = mergeCompletedIds(readLocal());
  if (!userId) return local;
  const guest = mergeCompletedIds(extras?.readGuest?.() ?? []);
  try {
    const remote = await readRemoteCompletions(kind);
    const merged = mergeCompletedIds(remote, local, guest);
    extras?.writeLocal?.(merged);
    try {
      if (merged.some((id) => !remote.includes(id))) {
        await writeRemoteCompletions(userId, kind, merged);
      }
    } catch {
      // Keep the merged list locally if uploading missing rows fails.
    }
    if (guest.length > 0) extras?.clearGuest?.();
    return merged;
  } catch {
    const merged = mergeCompletedIds(local, guest);
    extras?.writeLocal?.(merged);
    if (guest.length > 0) extras?.clearGuest?.();
    return merged;
  }
}

export async function persistCompletions(
  userId: string | null,
  kind: CompletionKind,
  ids: string[],
  writeLocal: (ids: string[]) => void,
): Promise<void> {
  const unique = mergeCompletedIds(ids);
  writeLocal(unique);
  if (!userId) return;
  try {
    await writeRemoteCompletions(userId, kind, unique);
  } catch {
    // Local copy stays available if the database write fails or the table is missing.
  }
}
