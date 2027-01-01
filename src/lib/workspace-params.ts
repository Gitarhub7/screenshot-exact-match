/** URL encoding of a degree-based progression and helpers for route search params. */
import { parseProgressionContent } from "@/music/core/content";
import type { ProgressionContent, Variant } from "@/music/core/progression";
import { type ChordQuality, type IntervalName, isChordQuality, isIntervalName } from "@/music/core/theory";

export function encodeProgression(content: ProgressionContent): string {
  return `${content.mode}~${content.chords.map((chord) => `${chord.root}.${chord.quality}`).join("_")}`;
}

export function decodeProgression(text: string | undefined): ProgressionContent | null {
  if (!text) return null;
  const [mode, list] = text.split("~");
  if (!list) return null;
  const chords = list.split("_").map((entry) => {
    const [root, quality] = entry.split(".");
    return { root, quality };
  });
  return parseProgressionContent({ mode, chords });
}

export function encodeOverrides(overrides: Record<number, ChordQuality>): string | undefined {
  const entries = Object.entries(overrides);
  return entries.length ? entries.map(([index, quality]) => `${index}.${quality}`).join("_") : undefined;
}

export function decodeOverrides(text: string | undefined): Record<number, ChordQuality> {
  const result: Record<number, ChordQuality> = {};
  for (const entry of (text ?? "").split("_")) {
    const [index, quality] = entry.split(".");
    if (index !== undefined && /^\d+$/.test(index) && isChordQuality(quality)) result[Number(index)] = quality;
  }
  return result;
}

export function encodeRootOverrides(overrides: Record<number, IntervalName>): string | undefined {
  const entries = Object.entries(overrides);
  return entries.length ? entries.map(([index, root]) => `${index}.${root}`).join("_") : undefined;
}

export function decodeRootOverrides(text: string | undefined): Record<number, IntervalName> {
  const result: Record<number, IntervalName> = {};
  for (const entry of (text ?? "").split("_")) {
    const [index, root] = entry.split(".");
    if (index !== undefined && /^\d+$/.test(index) && isIntervalName(root)) result[Number(index)] = root;
  }
  return result;
}

export const isVariant = (value: unknown): value is Variant =>
  value === "basis" || value === "aufgepeppt" || value === "profi";

export const str = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : typeof value === "number" ? String(value) : undefined;

export const num = (value: unknown): number | undefined => {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
};

/** Drops undefined values so optional search params are simply absent. */
export function compact<T extends Record<string, unknown>>(value: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) result[key] = entry;
  return result as { [K in keyof T]?: Exclude<T[K], undefined> };
}
