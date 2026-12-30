/** Local screenshot heuristics for tab staffs and chord boxes. */
import { clusterPeaks, colDarkRatio, isDark, matchGlyph, rowDarkRatio } from "./pixels";
import type { DetectedNote, ImagePixels, ScanResult, ScanUncertainty } from "./types";
import { emptyScan } from "./types";

function findTabLines(pixels: ImagePixels): number[] {
  const ratios = Array.from({ length: pixels.height }, (_, y) => rowDarkRatio(pixels, y, 150));
  const peaks = clusterPeaks(ratios, 0.28, 4);
  if (peaks.length < 6) return [];
  for (let i = 0; i <= peaks.length - 6; i++) {
    const group = peaks.slice(i, i + 6);
    const gaps = group.slice(1).map((value, index) => value - (group[index] ?? 0));
    const avg = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
    if (avg >= 8 && gaps.every((gap) => Math.abs(gap - avg) <= avg * 0.35)) return group;
  }
  return peaks.length === 6 ? peaks : [];
}

function findChordGrid(pixels: ImagePixels): { xs: number[]; ys: number[] } | null {
  const cols = Array.from({ length: pixels.width }, (_, x) => colDarkRatio(pixels, x, 150));
  const rows = Array.from({ length: pixels.height }, (_, y) => rowDarkRatio(pixels, y, 150));
  const xs = clusterPeaks(cols, 0.35, 4);
  const ys = clusterPeaks(rows, 0.35, 4);
  if (xs.length < 6 || ys.length < 4) return null;
  const stringXs = xs.slice(0, 6);
  const fretYs = ys.slice(0, 5);
  const xGap = ((stringXs[5] ?? 0) - (stringXs[0] ?? 0)) / 5;
  const ySpan = (fretYs[fretYs.length - 1] ?? 0) - (fretYs[0] ?? 0);
  const yGap = ySpan / Math.max(1, fretYs.length - 1);
  if (xGap < 6 || yGap < 6) return null;
  if (xGap > pixels.width / 3) return null;
  return { xs: stringXs, ys: fretYs };
}

function blobAround(
  pixels: ImagePixels,
  cx: number,
  cy: number,
  radius: number,
): { dark: number; total: number } {
  let dark = 0;
  let total = 0;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      total += 1;
      if (isDark(pixels, x, y, 150)) dark += 1;
    }
  }
  return { dark, total };
}

function readGlyphRun(
  pixels: ImagePixels,
  left: number,
  top: number,
  width: number,
  height: number,
): { text: string; score: number } | null {
  const first = matchGlyph(pixels, left, top, width, height);
  if (!first) return null;
  if (/[0-9]/.test(first.glyph) && width > height * 0.9) {
    const half = Math.floor(width / 2);
    const a = matchGlyph(pixels, left, top, half, height);
    const b = matchGlyph(pixels, left + half, top, width - half, height);
    if (a && b && /[0-9]/.test(a.glyph) && /[0-9]/.test(b.glyph)) {
      return { text: `${a.glyph}${b.glyph}`, score: (a.score + b.score) / 2 };
    }
  }
  return { text: first.glyph, score: first.score };
}

function scanTabImage(pixels: ImagePixels, lines: number[]): ScanResult {
  const timed: { x: number; note: DetectedNote }[] = [];
  for (let row = 0; row < lines.length; row++) {
    const y = lines[row] ?? 0;
    let x = 8;
    while (x < pixels.width - 6) {
      let dark = false;
      for (let dy = -6; dy <= 6; dy++) {
        if (isDark(pixels, x, y + dy, 130)) dark = true;
      }
      if (!dark) {
        x += 1;
        continue;
      }
      let left = x;
      while (left > 1 && isDark(pixels, left - 1, y, 160)) left -= 1;
      let right = x;
      while (right < pixels.width - 2 && isDark(pixels, right + 1, y, 160)) right += 1;
      const width = Math.max(5, right - left + 1);
      const glyph = readGlyphRun(pixels, left, y - 8, Math.min(18, width + 4), 16);
      if (glyph && /^\d{1,2}$/.test(glyph.text)) {
        const fret = Number(glyph.text);
        if (fret <= 24) {
          const note: DetectedNote = { string: 5 - row, fret, duration: 0.5 };
          const after = readGlyphRun(pixels, right + 2, y - 8, 10, 16);
          if (after?.text === "h") note.articulation = "hammer";
          if (after?.text === "p") note.articulation = "pull";
          if (after?.text === "b") {
            note.articulation = "bend";
            note.bendSemitones = 2;
          }
          timed.push({ x: left, note });
        }
      }
      x = Math.max(x + 1, right + 2);
    }
  }

  const notes = timed
    .sort((a, b) => a.x - b.x || b.note.string - a.note.string)
    .filter((entry, index, list) => {
      const prev = list[index - 1];
      return !prev || Math.abs(prev.x - entry.x) > 4 || prev.note.string !== entry.note.string;
    })
    .map((entry) => entry.note);

  if (notes.length === 0) {
    return emptyScan(
      "Eine Tabulatur mit sechs Linien ist sichtbar, die Bundzahlen ließen sich aber nicht sicher lesen.",
      {
        source: "local-image",
        kind: "lick",
        uncertain: [
          {
            field: "notes",
            reason:
              "Die lokale OCR hat die Ziffern nicht zuverlässig erkannt. Tab-Text einfügen oder im Builder setzen.",
          },
        ],
      },
    );
  }

  const uncertain: ScanUncertainty[] = [
    {
      field: "rhythm",
      reason:
        "Notenwerte wurden im Screenshot nicht sicher erkannt und vorläufig als Achtel gesetzt.",
    },
    {
      field: "meter",
      reason: "Die Taktart wurde im Bild nicht gelesen. Voreinstellung ist 4/4.",
    },
  ];

  return {
    recognized: true,
    source: "local-image",
    kind: "lick",
    confidence: Math.min(0.7, 0.4 + notes.length * 0.03),
    uncertain,
    warnings: [],
    notes,
    meter: "4/4",
    bars: 1,
    message: `${notes.length} Töne lokal aus dem Tab-Screenshot gelesen. Unsichere Stellen bitte prüfen.`,
  };
}

function markAboveNut(pixels: ImagePixels, x: number, top: number): "mute" | "open" | "none" {
  const from = Math.max(0, top - 20);
  const to = Math.max(0, top - 3);
  let dark = 0;
  let sumX = 0;
  let sumY = 0;
  for (let y = from; y <= to; y++) {
    for (let dx = -6; dx <= 6; dx++) {
      if (!isDark(pixels, x + dx, y, 160)) continue;
      dark += 1;
      sumX += x + dx;
      sumY += y;
    }
  }
  if (dark < 6) return "none";
  const cx = Math.round(sumX / dark);
  const cy = Math.round(sumY / dark);
  const diag =
    isDark(pixels, cx - 3, cy - 3, 160) &&
    isDark(pixels, cx + 3, cy + 3, 160) &&
    isDark(pixels, cx - 3, cy + 3, 160) &&
    isDark(pixels, cx + 3, cy - 3, 160);
  return diag ? "mute" : "open";
}

function scanChordImage(pixels: ImagePixels, grid: { xs: number[]; ys: number[] }): ScanResult {
  const frets: (number | null)[] = [];
  const uncertain: ScanUncertainty[] = [];
  const top = grid.ys[0] ?? 0;
  const gapY = ((grid.ys[grid.ys.length - 1] ?? top) - top) / Math.max(1, grid.ys.length - 1);

  for (let string = 0; string < 6; string++) {
    const x = grid.xs[string] ?? 0;
    let found: number | undefined;
    for (let fret = 1; fret <= Math.max(4, grid.ys.length - 1); fret++) {
      const y = Math.round(top + (fret - 0.5) * gapY);
      const blob = blobAround(pixels, x, y, Math.max(3, Math.round(gapY * 0.22)));
      if (blob.dark / blob.total > 0.45) {
        found = fret;
        break;
      }
    }
    if (found !== undefined) {
      frets.push(found);
      continue;
    }
    const mark = markAboveNut(pixels, x, top);
    if (mark !== "none") {
      frets.push(mark === "mute" ? null : 0);
      continue;
    }
    frets.push(0);
    uncertain.push({
      field: `string-${string + 1}`,
      reason: `Saite ${string + 1}: weder Punkt noch x/o sicher erkannt, vorläufig offen gelesen.`,
    });
  }

  if (!frets.some((fret) => fret !== null && fret > 0) && !frets.includes(null)) {
    const anyOpenMark = grid.xs.some(
      (x) => blobAround(pixels, x, Math.max(2, top - 8), 4).dark > 4,
    );
    if (!anyOpenMark) {
      return emptyScan("Ein Griffbrett-Raster ist sichtbar, die Fingerpunkte aber nicht.", {
        source: "local-image",
        kind: "chord",
      });
    }
  }

  return {
    recognized: true,
    source: "local-image",
    kind: "chord",
    confidence: uncertain.length === 0 ? 0.74 : 0.52,
    uncertain,
    warnings: [],
    notes: [],
    chordFrets: frets,
    message: "Akkordgriff lokal aus dem Diagramm gelesen. Bitte im Builder prüfen.",
  };
}

export function scanImagePixels(pixels: ImagePixels): ScanResult {
  if (pixels.width < 24 || pixels.height < 24) {
    return emptyScan("Das Bild ist zu klein für eine Erkennung.", { source: "local-image" });
  }
  const tabLines = findTabLines(pixels);
  const chordGrid = findChordGrid(pixels);
  if (tabLines.length === 6 && (!chordGrid || pixels.width > pixels.height * 1.15)) {
    return scanTabImage(pixels, tabLines);
  }
  if (chordGrid) return scanChordImage(pixels, chordGrid);
  if (tabLines.length === 6) return scanTabImage(pixels, tabLines);
  return emptyScan(
    "Im Screenshot wurden weder sechs Tab-Linien noch ein Akkordraster sicher gefunden.",
    { source: "local-image" },
  );
}
