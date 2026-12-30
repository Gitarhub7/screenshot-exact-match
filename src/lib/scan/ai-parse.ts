/** Strict parsing of an AI scan payload. Missing notes stay missing. */
import { METER_IDS, type Articulation, type Meter } from "@/music/core/progression";
import { parseChordSymbol, parseKeyId } from "@/music/core/theory";
import type { DetectedNote, ScanResult, ScanUncertainty } from "./types";
import { emptyScan } from "./types";

const ARTICULATIONS = ["bend", "slide", "hammer", "pull", "vibrato"] as const;

function isArticulation(value: unknown): value is Articulation {
  return typeof value === "string" && (ARTICULATIONS as readonly string[]).includes(value);
}

function isMeter(value: unknown): value is Meter {
  return typeof value === "string" && (METER_IDS as string[]).includes(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseNote(value: unknown): DetectedNote | null {
  const row = asRecord(value);
  if (!row) return null;
  const string = Number(row["string"]);
  const fret = Number(row["fret"]);
  if (!Number.isInteger(string) || string < 0 || string > 5) return null;
  if (!Number.isInteger(fret) || fret < 0 || fret > 24) return null;
  const note: DetectedNote = { string, fret };
  const duration = Number(row["duration"]);
  if (Number.isFinite(duration) && duration > 0) note.duration = duration;
  if (isArticulation(row["articulation"])) note.articulation = row["articulation"];
  const bend = Number(row["bendSemitones"]);
  if (Number.isFinite(bend) && bend > 0) note.bendSemitones = bend;
  return note;
}

function parseFrets(value: unknown): (number | null)[] | null {
  if (!Array.isArray(value) || value.length !== 6) return null;
  const frets: (number | null)[] = [];
  for (const entry of value) {
    if (entry === null || entry === "x" || entry === "X") {
      frets.push(null);
      continue;
    }
    const fret = Number(entry);
    if (!Number.isInteger(fret) || fret < 0 || fret > 24) return null;
    frets.push(fret);
  }
  return frets;
}

export function parseAiScanPayload(value: unknown): ScanResult {
  const row = asRecord(value);
  if (!row) {
    return emptyScan("Die KI-Antwort war kein lesbares Ergebnis.", { source: "ai" });
  }
  const notes = Array.isArray(row["notes"])
    ? row["notes"].map(parseNote).filter((note): note is DetectedNote => note !== null)
    : [];
  const chordFrets = parseFrets(row["chordFrets"]);
  const kindRaw = row["kind"];
  const kind =
    kindRaw === "lick" || kindRaw === "solo" || kindRaw === "chord"
      ? kindRaw
      : chordFrets
        ? "chord"
        : "lick";
  const uncertain: ScanUncertainty[] = Array.isArray(row["uncertain"])
    ? row["uncertain"]
        .map((entry) => {
          if (typeof entry === "string") return { field: "scan", reason: entry };
          const item = asRecord(entry);
          if (!item || typeof item["reason"] !== "string") return null;
          return {
            field: typeof item["field"] === "string" ? item["field"] : "scan",
            reason: item["reason"],
          };
        })
        .filter((entry): entry is ScanUncertainty => entry !== null)
    : [];
  const confidenceRaw = Number(row["confidence"]);
  const confidence = Number.isFinite(confidenceRaw)
    ? Math.max(0, Math.min(1, confidenceRaw > 1 ? confidenceRaw / 100 : confidenceRaw))
    : 0.4;

  if (kind === "chord") {
    if (!chordFrets) {
      return emptyScan("Die KI hat keinen vollständigen Akkordgriff geliefert.", {
        source: "ai",
        uncertain,
      });
    }
    const result: ScanResult = {
      recognized: true,
      source: "ai",
      kind: "chord",
      confidence,
      uncertain,
      warnings: [],
      notes: [],
      chordFrets,
      message: "Die KI hat einen Akkordgriff geliefert. Bitte im Builder prüfen.",
    };
    if (typeof row["chordName"] === "string" && parseChordSymbol(row["chordName"])) {
      result.chordName = row["chordName"];
    } else {
      result.uncertain = [
        ...result.uncertain,
        { field: "chordName", reason: "Die KI hat keinen gültigen Akkordnamen geliefert." },
      ];
    }
    return result;
  }

  if (notes.length === 0) {
    return emptyScan("Die KI hat keine gültigen Töne geliefert.", { source: "ai", uncertain });
  }

  const result: ScanResult = {
    recognized: true,
    source: "ai",
    kind: kind === "solo" ? "solo" : "lick",
    confidence,
    uncertain,
    warnings: [],
    notes,
    message: `Die KI hat ${notes.length} Töne geliefert. Bitte im Builder prüfen.`,
  };
  if (isMeter(row["meter"])) result.meter = row["meter"];
  else {
    result.uncertain = [
      ...result.uncertain,
      { field: "meter", reason: "Die KI hat keine gültige Taktart geliefert." },
    ];
  }
  const bars = Number(row["bars"]);
  if (Number.isInteger(bars) && bars > 0) result.bars = bars;
  if (typeof row["key"] === "string" && parseKeyId(row["key"])) result.keyId = row["key"];
  else {
    result.uncertain = [
      ...result.uncertain,
      { field: "key", reason: "Die KI hat keine gültige Tonart geliefert." },
    ];
  }
  return result;
}

export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(trimmed);
  const raw = fenced?.[1]?.trim() ?? trimmed;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as unknown;
  } catch {
    return null;
  }
}
