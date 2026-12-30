/** Read fret numbers from an SVG tab or chord diagram when text nodes exist. */
import { parseChordText } from "./parse-chord-text";
import { parseTabText } from "./parse-tab-text";
import type { DetectedNote, ScanResult } from "./types";
import { emptyScan } from "./types";

interface SvgText {
  x: number;
  y: number;
  text: string;
}

function svgTexts(svg: string): SvgText[] {
  const items: SvgText[] = [];
  const pattern = /<text\b([^>]*)>([^<]*)<\/text>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(svg))) {
    const attrs = match[1] ?? "";
    const text = (match[2] ?? "").trim();
    if (!text) continue;
    const x = Number(/x="([^"]+)"/.exec(attrs)?.[1] ?? "0");
    const y = Number(/y="([^"]+)"/.exec(attrs)?.[1] ?? "0");
    items.push({ x, y, text });
  }
  return items;
}

function cluster(values: number[], gap: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[] = [];
  for (const value of sorted) {
    const last = groups[groups.length - 1];
    if (last === undefined || value - last > gap) groups.push(value);
    else groups[groups.length - 1] = (last + value) / 2;
  }
  return groups;
}

function parseFretToken(text: string): { fret: number; sign: string } | null {
  const match = /^(\d{1,2})([bhp/\\~])?$/.exec(text);
  if (!match) return null;
  const fret = Number(match[1]);
  if (fret > 24) return null;
  return { fret, sign: match[2] ?? "" };
}

function articulationFromSign(sign: string): DetectedNote["articulation"] {
  if (sign === "b") return "bend";
  if (sign === "h") return "hammer";
  if (sign === "p") return "pull";
  if (sign === "/" || sign === "\\") return "slide";
  if (sign === "~") return "vibrato";
  return undefined;
}

export function parseSvgScan(svg: string): ScanResult {
  const trimmed = svg.trim();
  if (!trimmed.includes("<svg")) {
    return emptyScan("Die Datei ist kein SVG.", { source: "local-svg" });
  }
  const texts = svgTexts(trimmed);
  const joined = texts.map((item) => item.text).join("\n");
  const tab = parseTabText(joined);
  if (tab.recognized) return { ...tab, source: "local-svg" };
  const chord = parseChordText(joined);
  if (chord.recognized) return { ...chord, source: "local-svg" };

  const fretted = texts
    .map((item) => ({ ...item, parsed: parseFretToken(item.text) }))
    .filter((item) => item.parsed);
  if (fretted.length === 0) {
    return emptyScan("Im SVG wurden keine lesbaren Bundzahlen gefunden.", {
      source: "local-svg",
      rawText: joined,
    });
  }

  const labelYs = cluster(
    texts.filter((item) => /^[EADGBHe]$/.test(item.text)).map((item) => item.y),
    6,
  );
  const ys = cluster(
    fretted.map((item) => item.y),
    6,
  );
  const rows = (labelYs.length >= 4 ? labelYs : ys).sort((a, b) => a - b);
  if (rows.length >= 2 && rows.length <= 7) {
    const notes: DetectedNote[] = [];
    const ordered = [...fretted].sort((a, b) => a.x - b.x || a.y - b.y);
    for (const item of ordered) {
      const row = rows.reduce(
        (best, value, index) =>
          Math.abs(value - item.y) < Math.abs((rows[best] ?? 0) - item.y) ? index : best,
        0,
      );
      const string = Math.max(0, Math.min(5, rows.length - 1 - row));
      const note: DetectedNote = { string, fret: item.parsed!.fret, duration: 0.5 };
      const articulation = articulationFromSign(item.parsed!.sign);
      if (articulation) note.articulation = articulation;
      if (articulation === "bend") note.bendSemitones = 2;
      notes.push(note);
    }
    const uncertain = [
      {
        field: "rhythm",
        reason: "Im SVG standen Bundzahlen, aber keine sicheren Notenwerte.",
      },
    ];
    if (labelYs.length < 6) {
      uncertain.push({
        field: "strings",
        reason: "Die Saitenzuordnung im SVG ist nicht vollständig beschriftet.",
      });
    }
    return {
      recognized: notes.length > 0,
      source: "local-svg",
      kind: "lick",
      confidence: labelYs.length >= 6 ? 0.84 : 0.68,
      uncertain,
      warnings: [],
      notes,
      meter: "4/4",
      bars: 1,
      rawText: joined,
      message: `${notes.length} Töne aus dem SVG gelesen. Bitte im Builder prüfen.`,
    };
  }

  return emptyScan("Das SVG ließ sich weder als Tab noch als Akkordgriff lesen.", {
    source: "local-svg",
    rawText: joined,
  });
}
