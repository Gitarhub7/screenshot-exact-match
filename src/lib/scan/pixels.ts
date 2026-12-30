/** Pixel helpers for local screenshot heuristics. */
import type { ImagePixels } from "./types";

export function grayAt(pixels: ImagePixels, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= pixels.width || y >= pixels.height) return 255;
  const index = (y * pixels.width + x) * 4;
  const r = pixels.data[index] ?? 255;
  const g = pixels.data[index + 1] ?? 255;
  const b = pixels.data[index + 2] ?? 255;
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
}

export function isDark(pixels: ImagePixels, x: number, y: number, threshold = 140): boolean {
  return grayAt(pixels, x, y) < threshold;
}

export function rowDarkRatio(pixels: ImagePixels, y: number, threshold = 140): number {
  let dark = 0;
  for (let x = 0; x < pixels.width; x++) {
    if (isDark(pixels, x, y, threshold)) dark += 1;
  }
  return dark / Math.max(1, pixels.width);
}

export function colDarkRatio(pixels: ImagePixels, x: number, threshold = 140): number {
  let dark = 0;
  for (let y = 0; y < pixels.height; y++) {
    if (isDark(pixels, x, y, threshold)) dark += 1;
  }
  return dark / Math.max(1, pixels.height);
}

export function clusterPeaks(values: number[], minValue: number, minGap: number): number[] {
  const peaks: number[] = [];
  let start = -1;
  for (let i = 0; i <= values.length; i++) {
    const active = i < values.length && (values[i] ?? 0) >= minValue;
    if (active && start < 0) start = i;
    if (!active && start >= 0) {
      const end = i - 1;
      let best = start;
      for (let j = start; j <= end; j++) {
        if ((values[j] ?? 0) > (values[best] ?? 0)) best = j;
      }
      if (peaks.length === 0 || best - (peaks[peaks.length - 1] ?? 0) >= minGap) peaks.push(best);
      start = -1;
    }
  }
  return peaks;
}

export function createPixels(width: number, height: number, fill = 255): ImagePixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = fill;
    data[i + 1] = fill;
    data[i + 2] = fill;
    data[i + 3] = 255;
  }
  return { width, height, data };
}

export function setPixel(pixels: ImagePixels, x: number, y: number, value: number): void {
  if (x < 0 || y < 0 || x >= pixels.width || y >= pixels.height) return;
  const index = (Math.round(y) * pixels.width + Math.round(x)) * 4;
  pixels.data[index] = value;
  pixels.data[index + 1] = value;
  pixels.data[index + 2] = value;
  pixels.data[index + 3] = 255;
}

export function drawHLine(
  pixels: ImagePixels,
  y: number,
  x0: number,
  x1: number,
  value = 20,
): void {
  for (let x = x0; x <= x1; x++) setPixel(pixels, x, y, value);
}

export function drawVLine(
  pixels: ImagePixels,
  x: number,
  y0: number,
  y1: number,
  value = 20,
): void {
  for (let y = y0; y <= y1; y++) setPixel(pixels, x, y, value);
}

export function fillCircle(
  pixels: ImagePixels,
  cx: number,
  cy: number,
  radius: number,
  value = 20,
): void {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) setPixel(pixels, x, y, value);
    }
  }
}

export function drawCircle(
  pixels: ImagePixels,
  cx: number,
  cy: number,
  radius: number,
  value = 20,
): void {
  for (let angle = 0; angle < 360; angle += 4) {
    const rad = (angle * Math.PI) / 180;
    setPixel(
      pixels,
      Math.round(cx + Math.cos(rad) * radius),
      Math.round(cy + Math.sin(rad) * radius),
      value,
    );
  }
}

export function drawX(pixels: ImagePixels, cx: number, cy: number, size: number, value = 20): void {
  for (let i = -size; i <= size; i++) {
    setPixel(pixels, cx + i, cy + i, value);
    setPixel(pixels, cx + i, cy - i, value);
  }
}

/** 5×7 digit and mark bitmaps used by tests and local OCR matching. */
export const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  p: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  x: ["10001", "01010", "00100", "00100", "00100", "01010", "10001"],
};

export function drawGlyph(
  pixels: ImagePixels,
  glyph: string,
  left: number,
  top: number,
  scale = 2,
  value = 10,
): void {
  const rows = GLYPHS[glyph];
  if (!rows) return;
  rows.forEach((row, y) => {
    [...row].forEach((bit, x) => {
      if (bit !== "1") return;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          setPixel(pixels, left + x * scale + dx, top + y * scale + dy, value);
        }
      }
    });
  });
}

export function matchGlyph(
  pixels: ImagePixels,
  left: number,
  top: number,
  width: number,
  height: number,
): { glyph: string; score: number } | null {
  if (width < 3 || height < 5) return null;
  let best: { glyph: string; score: number } | null = null;
  for (const [glyph, rows] of Object.entries(GLYPHS)) {
    let hit = 0;
    let total = 0;
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        const sx = left + Math.floor(((gx + 0.5) * width) / 5);
        const sy = top + Math.floor(((gy + 0.5) * height) / 7);
        const expected = rows[gy]?.[gx] === "1";
        const dark = isDark(pixels, sx, sy, 150);
        total += 1;
        if (expected === dark) hit += 1;
      }
    }
    const score = hit / total;
    if (!best || score > best.score) best = { glyph, score };
  }
  return best && best.score >= 0.72 ? best : null;
}
