/** Shared scan result for tab and chord-diagram recognition. */
import type { Articulation, Meter } from "@/music/core/progression";
import type { BuilderTemplateType } from "@/music/core/content";

export type ScanSource = "local-text" | "local-image" | "local-svg" | "ai" | "none";

export type ScanKind = BuilderTemplateType | "unknown";

export interface ScanUncertainty {
  field: string;
  reason: string;
}

export interface DetectedNote {
  /** 0 = low E, 5 = high e. */
  string: number;
  fret: number;
  duration?: number;
  articulation?: Articulation;
  bendSemitones?: number;
}

export interface ImagePixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface ScanInput {
  text?: string;
  svg?: string;
  pixels?: ImagePixels;
  imageDataUrl?: string;
  preferredKind?: BuilderTemplateType | "auto";
}

export interface ScanResult {
  recognized: boolean;
  source: ScanSource;
  kind: ScanKind;
  confidence: number;
  uncertain: ScanUncertainty[];
  warnings: string[];
  notes: DetectedNote[];
  meter?: Meter;
  bars?: number;
  keyId?: string;
  chordFrets?: (number | null)[];
  chordName?: string;
  rawText?: string;
  message: string;
}

export const LICENSE_HINT =
  "Lade nur eigene oder lizenzierte Vorlagen hoch. Fremde Lehrbücher, Apps und geschützte Tabs gehören nicht hierher.";

export function emptyScan(message: string, extras: Partial<ScanResult> = {}): ScanResult {
  return {
    recognized: false,
    source: "none",
    kind: "unknown",
    confidence: 0,
    uncertain: [],
    warnings: [],
    notes: [],
    message,
    ...extras,
  };
}

export function addUncertainty(result: ScanResult, field: string, reason: string): ScanResult {
  if (result.uncertain.some((entry) => entry.field === field && entry.reason === reason)) {
    return result;
  }
  return { ...result, uncertain: [...result.uncertain, { field, reason }] };
}
