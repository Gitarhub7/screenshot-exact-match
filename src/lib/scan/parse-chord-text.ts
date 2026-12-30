/** Parse ASCII chord shapes such as x32010 or six fret lines. */
import { parseChordSymbol } from "@/music/core/theory";
import type { ScanResult, ScanUncertainty } from "./types";
import { emptyScan } from "./types";

function parseFretToken(token: string): number | null | undefined {
  const value = token.trim().toLowerCase();
  if (value === "x" || value === "×" || value === "-") return null;
  if (/^\d{1,2}$/.test(value)) {
    const fret = Number(value);
    return fret <= 24 ? fret : undefined;
  }
  return undefined;
}

function fretsFromTokens(tokens: string[]): (number | null)[] | null {
  if (tokens.length !== 6) return null;
  const frets: (number | null)[] = [];
  for (const token of tokens) {
    const fret = parseFretToken(token);
    if (fret === undefined) return null;
    frets.push(fret);
  }
  return frets.some((fret) => fret !== null) ? frets : null;
}

function compactShape(text: string): (number | null)[] | null {
  const match = /(?:^|[^0-9xX×])([xX×0-9]{6})(?:[^0-9xX×]|$)/.exec(text.replace(/\s+/g, ""));
  if (!match?.[1]) return null;
  return fretsFromTokens(match[1].split(""));
}

function spacedShape(text: string): (number | null)[] | null {
  const line = text
    .split("\n")
    .map((entry) => entry.trim())
    .find((entry) => /^(?:[xX×\d]{1,2}[\s,;|]+){5}[xX×\d]{1,2}$/.test(entry));
  if (!line) return null;
  return fretsFromTokens(line.split(/[\s,;|]+/).filter(Boolean));
}

function sixLineShape(text: string): (number | null)[] | null {
  const lines = text
    .split("\n")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (lines.length < 6) return null;
  const tokens = lines.slice(0, 6).map((line) => {
    const match = /([xX×]|[0-9]{1,2})\s*$/.exec(line.replace(/\|/g, " "));
    return match?.[1] ?? "";
  });
  return fretsFromTokens(tokens);
}

function detectChordName(text: string): string | undefined {
  const match = /\b([A-Ha-h](?:#|b)?(?:maj|min|m|dim|aug|sus2|sus4|add9|maj7|m7|7)?)\b/.exec(text);
  if (!match?.[1]) return undefined;
  return parseChordSymbol(match[1]) ? match[1] : undefined;
}

export function parseChordText(text: string): ScanResult {
  const trimmed = text.trim();
  if (!trimmed) return emptyScan("Kein Akkordtext vorhanden.");
  const frets = spacedShape(trimmed) ?? compactShape(trimmed) ?? sixLineShape(trimmed);
  if (!frets) {
    return emptyScan("Im Text wurde kein Akkordgriff mit sechs Saiten gefunden.", {
      rawText: trimmed,
      source: "local-text",
    });
  }
  const chordName = detectChordName(trimmed);
  const uncertain: ScanUncertainty[] = [];
  if (!chordName) {
    uncertain.push({
      field: "chordName",
      reason: "Kein Akkordname gelesen. Grundton und Typ werden aus dem Griff geschätzt.",
    });
  }
  const result: ScanResult = {
    recognized: true,
    source: "local-text",
    kind: "chord",
    confidence: chordName ? 0.9 : 0.72,
    uncertain,
    warnings: [],
    notes: [],
    chordFrets: frets,
    rawText: trimmed,
    message: "Akkordgriff aus dem Text gelesen. Bitte im Builder prüfen.",
  };
  if (chordName) result.chordName = chordName;
  return result;
}

export function chordTextLooksPresent(text: string): boolean {
  return parseChordText(text).recognized;
}
