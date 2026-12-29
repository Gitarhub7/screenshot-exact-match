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

export function readSavedProgressions(ownerId: string): SavedProgression[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(ownerId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const record = entry as Record<string, unknown>;
      const content = parseProgressionContent(record["content"]);
      if (
        typeof record["id"] !== "string" ||
        typeof record["title"] !== "string" ||
        typeof record["keyId"] !== "string" ||
        typeof record["createdAt"] !== "string" ||
        !content
      ) {
        return [];
      }
      return [
        {
          id: record["id"],
          title: record["title"],
          content,
          keyId: record["keyId"],
          createdAt: record["createdAt"],
        },
      ];
    });
  } catch {
    return [];
  }
}

export function writeSavedProgressions(ownerId: string, items: SavedProgression[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(storageKey(ownerId), JSON.stringify(items));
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

export function findSavedProgression(
  ownerId: string,
  encoded: string | undefined,
): SavedProgression | undefined {
  if (!encoded) return undefined;
  return readSavedProgressions(ownerId).find(
    (entry) => encodeProgression(entry.content) === encoded,
  );
}

export function contentWithQualities(
  content: ProgressionContent,
  qualities: readonly (ProgressionContent["chords"][number]["quality"] | undefined)[],
): ProgressionContent {
  return {
    mode: content.mode,
    chords: content.chords.map((chord, index) => ({
      root: chord.root,
      quality: qualities[index] ?? chord.quality,
    })),
  };
}
