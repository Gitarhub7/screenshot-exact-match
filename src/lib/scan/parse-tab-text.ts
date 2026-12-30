/** Parse ASCII guitar tablature into frets, bars, meter and techniques. */
import type { Articulation, Meter } from "@/music/core/progression";
import { METER_IDS } from "@/music/core/progression";
import type { DetectedNote, ScanResult, ScanUncertainty } from "./types";
import { emptyScan } from "./types";

const TAB_LINE = /^\s*([eEbBhHgGdDaA]|[A-Ga-g][#b]?)?\s*\|?[\s\-0-9hpbrvxX~/\\().|]+\|?\s*$/;

interface TabLine {
  label: string | null;
  body: string;
}

function isMeter(value: string): value is Meter {
  return (METER_IDS as string[]).includes(value);
}

function looksLikeTabLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 4) return false;
  if (!/[-|]/.test(trimmed)) return false;
  if (!/\d/.test(trimmed) && !/\|/.test(trimmed)) return false;
  return TAB_LINE.test(trimmed);
}

function splitTabLine(line: string): TabLine {
  const match = /^\s*([eEbBhHgGdDaA]|[A-Ga-g][#b]?)?\s*\|?(.*)$/.exec(line);
  const label = match?.[1] ?? null;
  let body = match?.[2] ?? line;
  if (body.endsWith("|")) body = body.slice(0, -1);
  return { label, body };
}

function collectTabBlocks(text: string): TabLine[][] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: TabLine[][] = [];
  let current: TabLine[] = [];
  for (const line of lines) {
    if (looksLikeTabLine(line)) {
      current.push(splitTabLine(line));
      continue;
    }
    if (current.length >= 4) blocks.push(current);
    current = [];
  }
  if (current.length >= 4) blocks.push(current);
  return blocks;
}

function stringOrder(block: TabLine[]): number[] | null {
  if (block.length < 6) return null;
  const labels = block.slice(0, 6).map((line) => line.label?.toUpperCase() ?? "");
  const highFirst = labels[0] === "E" && (labels[1] === "B" || labels[1] === "H");
  const lowFirst = labels[0] === "E" && labels[1] === "A" && labels[5] === "E";
  if (highFirst) return [5, 4, 3, 2, 1, 0];
  if (lowFirst) return [0, 1, 2, 3, 4, 5];
  return [5, 4, 3, 2, 1, 0];
}

function padBodies(block: TabLine[]): string[] {
  const bodies = block.slice(0, 6).map((line) => line.body);
  const width = Math.max(...bodies.map((body) => body.length), 0);
  return bodies.map((body) => body.padEnd(width, "-"));
}

function readFret(body: string, index: number): { fret: number; length: number } | null {
  const first = body[index];
  if (!first || first < "0" || first > "9") return null;
  const second = body[index + 1];
  if (second && second >= "0" && second <= "9") {
    const fret = Number(`${first}${second}`);
    if (fret <= 24) return { fret, length: 2 };
  }
  return { fret: Number(first), length: 1 };
}

function techniqueAfter(chars: string): {
  articulation?: Articulation;
  bendTarget?: number;
} {
  const text = chars.toLowerCase();
  if (text.includes("h")) return { articulation: "hammer" };
  if (text.includes("p")) return { articulation: "pull" };
  if (text.includes("/") || text.includes("\\") || text.includes("s"))
    return { articulation: "slide" };
  if (text.includes("~") || text.includes("v")) return { articulation: "vibrato" };
  if (text.includes("b")) {
    const target = /(\d{1,2})/.exec(text.replace(/b/, " b"));
    const bendTarget = target ? Number(target[1]) : undefined;
    return bendTarget !== undefined
      ? { articulation: "bend", bendTarget }
      : { articulation: "bend" };
  }
  return {};
}

function parseBlock(block: TabLine[]): {
  notes: DetectedNote[];
  bars: number;
  warnings: string[];
  uncertain: ScanUncertainty[];
} {
  const order = stringOrder(block);
  const warnings: string[] = [];
  const uncertain: ScanUncertainty[] = [];
  if (!order) {
    return {
      notes: [],
      bars: 0,
      warnings: ["Es wurden keine sechs Tab-Zeilen gefunden."],
      uncertain,
    };
  }
  if (block.length !== 6) {
    uncertain.push({
      field: "strings",
      reason: `Es wurden ${block.length} Tab-Zeilen gelesen, erwartet sind sechs.`,
    });
  }
  if (!block[0]?.label) {
    uncertain.push({
      field: "stringOrder",
      reason: "Die Saitenbeschriftung fehlt. Angenommen ist die hohe e-Saite oben.",
    });
  }

  const bodies = padBodies(block);
  const width = bodies[0]?.length ?? 0;
  const notes: DetectedNote[] = [];
  let last: { note: DetectedNote; column: number } | null = null;
  const bars = Math.max(
    1,
    (bodies[0]?.match(/\|/g) ?? []).length > 0
      ? bodies[0]!.split("|").filter((part) => part.length > 0).length
      : 1,
  );

  for (let column = 0; column < width; column++) {
    const marks = bodies.map((body) => body[column] ?? "-");
    if (marks.every((mark) => mark === "|" || mark === " " || mark === "-")) {
      continue;
    }

    const hits: { string: number; fret: number; length: number }[] = [];
    for (let row = 0; row < 6; row++) {
      const body = bodies[row];
      if (!body) continue;
      const previous = column > 0 ? body[column - 1] : "-";
      if (previous && previous >= "0" && previous <= "9") continue;
      const read = readFret(body, column);
      if (!read) continue;
      const string = order[row];
      if (string === undefined) continue;
      hits.push({ string, fret: read.fret, length: read.length });
    }
    if (hits.length === 0) continue;
    if (hits.length > 1) {
      warnings.push("Mehrstimmige Stellen wurden auf den höchsten Ton reduziert.");
    }
    hits.sort((a, b) => b.string - a.string);
    const chosen = hits[0]!;
    const body = bodies[order.indexOf(chosen.string)] ?? "";
    const after = body.slice(column + chosen.length, column + chosen.length + 4);
    const tech = techniqueAfter(after);
    const note: DetectedNote = { string: chosen.string, fret: chosen.fret };
    if (tech.articulation === "vibrato") note.articulation = "vibrato";
    if (tech.articulation === "bend") {
      note.articulation = "bend";
      note.bendSemitones =
        tech.bendTarget !== undefined ? Math.max(1, tech.bendTarget - chosen.fret) : 2;
      if (tech.bendTarget === undefined) {
        uncertain.push({
          field: "bend",
          reason: "Ein Bending ohne Zielbund wurde als Ganztonbend gelesen.",
        });
      }
    }
    if (last && tech.articulation && ["hammer", "pull", "slide"].includes(tech.articulation)) {
      note.articulation = tech.articulation;
    } else if (
      last &&
      /[hp/\\]/.test(bodies.map((line) => line.slice(last!.column, column)).join(""))
    ) {
      const between = bodies.map((line) => line.slice(last!.column, column)).join("");
      const linked = techniqueAfter(between);
      if (linked.articulation && ["hammer", "pull", "slide"].includes(linked.articulation)) {
        note.articulation = linked.articulation;
      }
    }
    notes.push(note);
    last = { note, column };
  }

  const trailingBars = bodies.some((body) => body.includes("|"));
  if (!trailingBars) {
    uncertain.push({
      field: "bars",
      reason: "Keine Taktstriche gefunden. Die Taktzahl bleibt geschätzt.",
    });
  }
  return { notes, bars: Math.max(1, bars), warnings, uncertain };
}

function detectMeter(text: string): Meter | undefined {
  const match = /\b(4\/4|3\/4|6\/8)\b/.exec(text);
  return match && isMeter(match[1] ?? "") ? (match[1] as Meter) : undefined;
}

function applyDurations(
  notes: DetectedNote[],
  meter: Meter | undefined,
  bars: number,
): DetectedNote[] {
  if (notes.length === 0) return notes;
  const beatsPerBar = meter === "3/4" || meter === "6/8" ? 3 : 4;
  const total = Math.max(1, bars) * beatsPerBar;
  const duration = total / notes.length;
  const allowed = [0.25, 0.5, 1, 2, 4];
  const nearest = allowed.reduce((best, value) =>
    Math.abs(value - duration) < Math.abs(best - duration) ? value : best,
  );
  return notes.map((note) => ({ ...note, duration: nearest }));
}

export function parseTabText(text: string): ScanResult {
  const trimmed = text.trim();
  if (!trimmed) return emptyScan("Kein Tab-Text vorhanden.");
  const blocks = collectTabBlocks(trimmed);
  if (blocks.length === 0) {
    return emptyScan("Im Text wurde keine Tabulatur mit Saitenlinien gefunden.", {
      rawText: trimmed,
      source: "local-text",
    });
  }

  const notes: DetectedNote[] = [];
  let bars = 0;
  const warnings: string[] = [];
  const uncertain: ScanUncertainty[] = [];
  for (const block of blocks) {
    const parsed = parseBlock(block);
    notes.push(...parsed.notes);
    bars += parsed.bars;
    warnings.push(...parsed.warnings);
    uncertain.push(...parsed.uncertain);
  }

  const meter = detectMeter(trimmed);
  if (!meter) {
    uncertain.push({
      field: "meter",
      reason: "Keine Taktart im Text gefunden. Voreinstellung ist 4/4.",
    });
  }
  if (notes.length === 0) {
    return emptyScan("Die Tab-Linien sind da, aber es wurden keine Bundzahlen gelesen.", {
      rawText: trimmed,
      source: "local-text",
      uncertain,
      warnings,
    });
  }

  const uniqueWarnings = [...new Set(warnings)];
  const withDuration = applyDurations(notes, meter, bars);
  if (withDuration.every((note) => note.duration === withDuration[0]?.duration)) {
    uncertain.push({
      field: "rhythm",
      reason: "Die Notenwerte standen nicht eindeutig im Tab. Die Dauer ist gleichmäßig verteilt.",
    });
  }

  const techniques = withDuration.filter((note) => note.articulation);
  if (techniques.length === 0 && /[bhp/\\~]/.test(trimmed)) {
    uncertain.push({
      field: "techniques",
      reason: "Technikzeichen waren sichtbar, ließen sich aber nicht sicher zuordnen.",
    });
  }

  const confidence = Math.max(
    0.35,
    Math.min(0.92, 0.55 + notes.length * 0.03 - uncertain.length * 0.06),
  );

  return {
    recognized: true,
    source: "local-text",
    kind: bars >= 4 ? "solo" : "lick",
    confidence,
    uncertain,
    warnings: uniqueWarnings,
    notes: withDuration,
    meter: meter ?? "4/4",
    bars: Math.max(1, bars),
    rawText: trimmed,
    message: `${notes.length} Töne aus dem Tab-Text gelesen. Bitte im Builder prüfen.`,
  };
}

export function tabTextLooksPresent(text: string): boolean {
  return collectTabBlocks(text).length > 0;
}
