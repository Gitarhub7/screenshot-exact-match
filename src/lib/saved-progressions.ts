import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { parseProgressionContent } from "@/music/core/content";
import type { ProgressionContent } from "@/music/core/progression";
import { encodeProgression } from "@/lib/workspace-params";

export interface SavedProgression {
  id: string;
  title: string;
  content: ProgressionContent;
  keyId: string;
  createdAt: string;
}

const STORAGE_KEY = "gitarhub.savedProgressions";

function storageKey(ownerId: string): string {
  return `${STORAGE_KEY}.${ownerId}`;
}

export function progressionOwnerId(userId: string | undefined): string {
  return userId ?? "guest";
}

function parseSavedProgression(entry: unknown): SavedProgression | null {
  if (!entry || typeof entry !== "object") return null;
  const record = entry as Record<string, unknown>;
  const content = parseProgressionContent(record["content"]);
  if (
    typeof record["id"] !== "string" ||
    typeof record["title"] !== "string" ||
    typeof record["keyId"] !== "string" ||
    typeof record["createdAt"] !== "string" ||
    !content
  ) {
    return null;
  }
  return {
    id: record["id"],
    title: record["title"],
    content,
    keyId: record["keyId"],
    createdAt: record["createdAt"],
  };
}

export function readSavedProgressions(ownerId: string): SavedProgression[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(ownerId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      const saved = parseSavedProgression(entry);
      return saved ? [saved] : [];
    });
  } catch {
    return [];
  }
}

export function writeSavedProgressions(ownerId: string, items: SavedProgression[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(storageKey(ownerId), JSON.stringify(items));
}

function fromRow(row: {
  id: string;
  title: string;
  key: string;
  content: NonNullable<Json>;
  created_at: string;
}): SavedProgression | null {
  return parseSavedProgression({
    id: row.id,
    title: row.title,
    keyId: row.key,
    content: row.content,
    createdAt: row.created_at,
  });
}

async function readRemoteProgressions(): Promise<SavedProgression[]> {
  const { data, error } = await supabase
    .from("saved_progressions")
    .select("id, title, key, content, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.flatMap((row) => {
    const saved = fromRow(row);
    return saved ? [saved] : [];
  });
}

async function insertRemoteProgression(
  item: Omit<SavedProgression, "id" | "createdAt">,
): Promise<SavedProgression> {
  const { data, error } = await supabase
    .from("saved_progressions")
    .insert({
      title: item.title,
      key: item.keyId,
      content: item.content as unknown as NonNullable<Json>,
    })
    .select("id, title, key, content, created_at")
    .single();
  if (error) throw error;
  const saved = fromRow(data);
  if (!saved) throw new Error("Die Akkordfolge konnte nicht gespeichert werden.");
  return saved;
}

export async function loadSavedProgressions(
  userId: string | undefined,
): Promise<SavedProgression[]> {
  if (!userId) return readSavedProgressions(progressionOwnerId(undefined));
  try {
    const remote = await readRemoteProgressions();
    const local = readSavedProgressions(userId);
    if (remote.length > 0 || local.length === 0) return remote;
    const imported: SavedProgression[] = [];
    for (const item of local) {
      imported.push(
        await insertRemoteProgression({
          title: item.title,
          content: item.content,
          keyId: item.keyId,
        }),
      );
    }
    return imported;
  } catch {
    return readSavedProgressions(userId);
  }
}

export function saveProgression(
  ownerId: string,
  item: Omit<SavedProgression, "id" | "createdAt">,
): SavedProgression {
  const encoded = encodeProgression(item.content);
  const existing = readSavedProgressions(ownerId);
  const duplicate = existing.find((entry) => encodeProgression(entry.content) === encoded);
  if (duplicate) return duplicate;
  const saved: SavedProgression = {
    ...item,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  writeSavedProgressions(ownerId, [saved, ...existing]);
  return saved;
}

export async function persistProgression(
  userId: string | undefined,
  item: Omit<SavedProgression, "id" | "createdAt">,
): Promise<SavedProgression> {
  if (!userId) return saveProgression(progressionOwnerId(undefined), item);
  const encoded = encodeProgression(item.content);
  const existing = await loadSavedProgressions(userId);
  const duplicate = existing.find((entry) => encodeProgression(entry.content) === encoded);
  if (duplicate) return duplicate;
  try {
    return await insertRemoteProgression(item);
  } catch {
    return saveProgression(userId, item);
  }
}

export interface SavedProgressionPatch {
  title?: string;
  content?: ProgressionContent;
  keyId?: string;
}

export function updateProgression(
  ownerId: string,
  id: string,
  patch: SavedProgressionPatch,
): SavedProgression {
  const existing = readSavedProgressions(ownerId);
  const current = existing.find((entry) => entry.id === id);
  if (!current) throw new Error("Diese Akkordfolge gibt es nicht mehr.");
  const updated: SavedProgression = {
    ...current,
    title: patch.title?.trim() || current.title,
    content: patch.content ?? current.content,
    keyId: patch.keyId ?? current.keyId,
  };
  writeSavedProgressions(
    ownerId,
    existing.map((entry) => (entry.id === id ? updated : entry)),
  );
  return updated;
}

export function deleteProgression(ownerId: string, id: string): void {
  writeSavedProgressions(
    ownerId,
    readSavedProgressions(ownerId).filter((entry) => entry.id !== id),
  );
}

async function updateRemoteProgression(
  id: string,
  patch: SavedProgressionPatch,
): Promise<SavedProgression> {
  const payload: { title?: string; key?: string; content?: NonNullable<Json> } = {};
  if (patch.title?.trim()) payload.title = patch.title.trim();
  if (patch.keyId) payload.key = patch.keyId;
  if (patch.content) payload.content = patch.content as unknown as NonNullable<Json>;
  const { data, error } = await supabase
    .from("saved_progressions")
    .update(payload)
    .eq("id", id)
    .select("id, title, key, content, created_at")
    .single();
  if (error) throw error;
  const saved = fromRow(data);
  if (!saved) throw new Error("Die Akkordfolge konnte nicht geändert werden.");
  return saved;
}

async function deleteRemoteProgression(id: string): Promise<void> {
  const { error } = await supabase.from("saved_progressions").delete().eq("id", id);
  if (error) throw error;
}

export async function persistUpdateProgression(
  userId: string | undefined,
  id: string,
  patch: SavedProgressionPatch,
): Promise<SavedProgression> {
  if (!userId) return updateProgression(progressionOwnerId(undefined), id, patch);
  try {
    const updated = await updateRemoteProgression(id, patch);
    const local = readSavedProgressions(userId);
    if (local.some((entry) => entry.id === id)) {
      writeSavedProgressions(
        userId,
        local.map((entry) => (entry.id === id ? updated : entry)),
      );
    }
    return updated;
  } catch {
    return updateProgression(userId, id, patch);
  }
}

export async function persistDeleteProgression(
  userId: string | undefined,
  id: string,
): Promise<void> {
  if (!userId) {
    deleteProgression(progressionOwnerId(undefined), id);
    return;
  }
  try {
    await deleteRemoteProgression(id);
  } catch {
    // Keep the local copy in sync even when the remote delete is unavailable.
  }
  deleteProgression(userId, id);
}

export function findSavedProgression(
  items: readonly SavedProgression[],
  encoded: string | undefined,
): SavedProgression | undefined {
  if (!encoded) return undefined;
  return items.find((entry) => encodeProgression(entry.content) === encoded);
}

export function contentWithQualities(
  content: ProgressionContent,
  qualities: readonly (ProgressionContent["chords"][number]["quality"] | undefined)[],
): ProgressionContent {
  return contentWithChordEdits(content, { qualities });
}

export function contentWithChordEdits(
  content: ProgressionContent,
  edits: {
    qualities?: readonly (ProgressionContent["chords"][number]["quality"] | undefined)[];
    roots?: readonly (ProgressionContent["chords"][number]["root"] | undefined)[];
  },
): ProgressionContent {
  return {
    ...content,
    chords: content.chords.map((chord, index) => {
      const root = edits.roots?.[index] ?? chord.root;
      const quality = edits.qualities?.[index] ?? chord.quality;
      const changed = root !== chord.root || quality !== chord.quality;
      const next = { ...chord, root, quality };
      if (changed) delete next.frets;
      return next;
    }),
  };
}
