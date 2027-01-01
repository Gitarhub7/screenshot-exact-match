/** URL encoding of a degree-based progression and helpers for route search params. */
import { parseProgressionContent } from "@/music/core/content";
import type { ProgressionContent, Variant } from "@/music/core/progression";
import { type ChordQuality, type IntervalName, isChordQuality, isIntervalName } from "@/music/core/theory";

function encodeFrets(frets: readonly (number | null)[]): string {
  return frets.map((fret) => (fret === null ? "x" : String(fret))).join("-");
}

function decodeFrets(text: string | undefined): (number | null)[] | undefined {
  if (!text) return undefined;
  const parts = text.split("-");
  if (parts.length !== 6) return undefined;
  const frets = parts.map((part) => {
    if (part === "x") return null;
    if (!/^\d+$/.test(part)) return undefined;
    const fret = Number(part);
    return fret >= 0 && fret <= 24 ? fret : undefined;
  });
  return frets.every((fret) => fret !== undefined) ? (frets as (number | null)[]) : undefined;
}

function encodeChord(chord: ProgressionContent["chords"][number]): string {
  let text = `${chord.root}.${chord.quality}`;
  if (
    chord.beats !== undefined ||
    chord.position !== undefined ||
    chord.frets ||
    chord.typeLabel !== undefined
  ) {
    text += `@${chord.beats ?? 4}@${chord.position ?? 0}`;
    if (chord.frets || chord.typeLabel !== undefined) {
      text += `@${chord.frets ? encodeFrets(chord.frets) : ""}`;
    }
    if (chord.typeLabel !== undefined) text += `@${encodeURIComponent(chord.typeLabel)}`;
  }
  return text;
}

export function encodeProgression(content: ProgressionContent): string {
  const body = `${content.mode}~${content.chords.map(encodeChord).join("_")}`;
  if (!content.own) return body;
  const meter = content.meter ? `${content.meter}~` : "";
  return `own:${content.originalKey ?? ""}~${meter}${body}`;
}

export function decodeProgression(text: string | undefined): ProgressionContent | null {
  if (!text) return null;
  let rest = text;
  let own = false;
  let originalKey: string | undefined;
  if (rest.startsWith("own:")) {
    own = true;
    rest = rest.slice(4);
    const split = rest.indexOf("~");
    if (split < 0) return null;
    originalKey = rest.slice(0, split) || undefined;
    rest = rest.slice(split + 1);
  }
  const parts = rest.split("~");
  let meter: string | undefined;
  let mode = parts[0];
  let list = parts[1];
  if (parts.length >= 3 && (parts[0] === "4/4" || parts[0] === "3/4" || parts[0] === "6/8")) {
    meter = parts[0];
    mode = parts[1];
    list = parts[2];
  }
  if (!list) return null;
  const chords = list.split("_").map((entry) => {
    const [spec, beatsText, positionText, fretsText, typeText] = entry.split("@");
    const [root, quality] = (spec ?? "").split(".");
    const chord: Record<string, unknown> = { root, quality };
    if (beatsText !== undefined) chord["beats"] = Number(beatsText);
    if (positionText !== undefined) chord["position"] = Number(positionText);
    const frets = decodeFrets(fretsText);
    if (frets) chord["frets"] = frets;
    if (typeText !== undefined) {
      try {
        chord["typeLabel"] = decodeURIComponent(typeText);
      } catch {
        chord["typeLabel"] = typeText;
      }
    }
    return chord;
  });
  return parseProgressionContent({
    mode,
    chords,
    ...(own ? { own: true, originalKey, ...(meter ? { meter } : {}) } : {}),
  });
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
