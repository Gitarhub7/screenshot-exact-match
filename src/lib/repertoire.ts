import { parseProgressionContent } from "@/music/core/content";
import type { ProgressionContent, Variant } from "@/music/core/progression";
import { METER_IDS, type Meter, clampBpm } from "@/music/core/progression";
import { parseKeyId } from "@/music/core/theory";
import { isGuitarType, type GuitarType } from "@/music/guitar/fretboard";
import { compact, encodeProgression, isVariant } from "@/lib/workspace-params";
import type { Json } from "@/integrations/supabase/types";
import type { RepertoireItem } from "@/lib/data";

export interface RepertoireParameters {
  variant: Variant;
  meter: Meter;
  barsPerChord: number;
  bpm: number;
  overrides: string | null;
  templateId: string | null;
}

export function parseRepertoireParameters(value: Json): RepertoireParameters {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const variant = isVariant(raw["variant"]) ? raw["variant"] : "basis";
  const meter = METER_IDS.includes(raw["meter"] as Meter) ? (raw["meter"] as Meter) : "4/4";
  const barsPerChord = raw["barsPerChord"] === 2 ? 2 : 1;
  const bpm = clampBpm(typeof raw["bpm"] === "number" ? raw["bpm"] : 90);
  const overrides = typeof raw["overrides"] === "string" ? raw["overrides"] : null;
  const templateId = typeof raw["templateId"] === "string" ? raw["templateId"] : null;
  return { variant, meter, barsPerChord, bpm, overrides, templateId };
}

export function parseRepertoireContent(item: RepertoireItem): ProgressionContent | null {
  return parseProgressionContent(item.content);
}

export function repertoirePlaySearch(item: RepertoireItem) {
  const content = parseRepertoireContent(item);
  const parameters = parseRepertoireParameters(item.parameters);
  const guitar: GuitarType | undefined = isGuitarType(item.guitar_type)
    ? item.guitar_type
    : undefined;
  return compact({
    item: item.id,
    n: item.title,
    k: parseKeyId(item.key) ? item.key : undefined,
    c: content ? encodeProgression(content) : undefined,
    t: parameters.templateId ?? undefined,
    v: parameters.variant,
    p: item.position,
    g: guitar,
    ov: parameters.overrides ?? undefined,
    bpm: parameters.bpm,
    m: parameters.meter,
    len: parameters.barsPerChord,
  });
}
