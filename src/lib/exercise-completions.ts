import { supabase } from "@/integrations/supabase/client";

export type CompletionKind = "practice" | "fretboard";

async function readRemoteCompletions(kind: CompletionKind): Promise<string[]> {
  const { data, error } = await supabase
    .from("exercise_completions")
    .select("exercise_id")
    .eq("kind", kind);
  if (error) throw error;
  return data.map((row) => row.exercise_id);
}

async function writeRemoteCompletions(kind: CompletionKind, ids: string[]): Promise<void> {
  const unique = [...new Set(ids)];
  const existing = await readRemoteCompletions(kind);
  const missing = unique.filter((id) => !existing.includes(id));
  if (missing.length === 0) return;
  const { error } = await supabase.from("exercise_completions").insert(
    missing.map((exercise_id) => ({
      kind,
      exercise_id,
    })),
  );
  if (error) throw error;
}

export async function loadCompletions(
  userId: string | null,
  kind: CompletionKind,
  readLocal: () => string[],
): Promise<string[]> {
  if (!userId) return readLocal();
  try {
    const remote = await readRemoteCompletions(kind);
    const local = readLocal();
    if (remote.length > 0 || local.length === 0) return remote;
    await writeRemoteCompletions(kind, local);
    return local;
  } catch {
    return readLocal();
  }
}

export async function persistCompletions(
  userId: string | null,
  kind: CompletionKind,
  ids: string[],
  writeLocal: (ids: string[]) => void,
): Promise<void> {
  writeLocal(ids);
  if (!userId) return;
  try {
    await writeRemoteCompletions(kind, ids);
  } catch {
    // Local copy stays available if the database write fails.
  }
}
