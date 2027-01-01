/**
 * Prepares tab as SVG and a simple PDF from realized events.
 * Social video stays a later module; this only ships image and PDF.
 */
import type { Naming } from "./theory";
import { STRING_COUNT, stringName } from "../guitar/fretboard";
import type { RealizedPiece } from "../guitar/realize";
import { buildTab } from "../guitar/tab";

export function tabSvg(piece: RealizedPiece, naming: Naming, title: string): string {
  const bars = buildTab(piece);
  const col = 28;
  const row = 16;
  const left = 28;
  const top = 28;
  const barWidth = left + (bars[0]?.columns ?? 8) * col + 8;
  const height = top + (STRING_COUNT - 1) * row + 28;
  const width = Math.max(320, bars.length * (barWidth + 12) + 16);
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + 28}" viewBox="0 0 ${width} ${height + 28}">`,
    `<rect width="100%" height="100%" fill="#f6efe4"/>`,
    `<text x="12" y="18" font-family="sans-serif" font-size="14" fill="#3b2a1a">${escapeXml(title)}</text>`,
  ];
  bars.forEach((bar, index) => {
    const origin = 12 + index * (barWidth + 12);
    const y = (string: number) => 28 + top + (STRING_COUNT - 1 - string) * row;
    for (let string = 0; string < STRING_COUNT; string++) {
      parts.push(
        `<line x1="${origin + left - 6}" x2="${origin + barWidth}" y1="${y(string)}" y2="${y(string)}" stroke="#8a7358" stroke-width="1"/>`,
      );
      if (index === 0) {
        parts.push(
          `<text x="${origin}" y="${y(string) + 4}" font-family="monospace" font-size="10" fill="#5c4a38">${stringName(string, naming)}</text>`,
        );
      }
    }
    for (const cell of bar.cells) {
      const x = origin + left + (cell.column + 0.5) * col;
      parts.push(
        `<text x="${x}" y="${y(cell.string) + 4}" text-anchor="middle" font-family="monospace" font-size="12" fill="#2a1c12">${cell.fret}${cell.sign}</text>`,
      );
    }
  });
  parts.push("</svg>");
  return parts.join("");
}

export function tabTextLines(piece: RealizedPiece, naming: Naming): string[] {
  const bars = buildTab(piece);
  const lines: string[] = [];
  for (const bar of bars) {
    lines.push(`Takt ${bar.index + 1}`);
    for (let string = STRING_COUNT - 1; string >= 0; string--) {
      const cells = Array.from({ length: bar.columns }, (_, column) => {
        const cell = bar.cells.find((entry) => entry.string === string && entry.column === column);
        return cell ? `${cell.fret}${cell.sign}`.padEnd(3, "-") : "---";
      });
      lines.push(`${stringName(string, naming).padEnd(2, " ")}|${cells.join("")}|`);
    }
    lines.push("");
  }
  return lines;
}

export function tabPdf(piece: RealizedPiece, naming: Naming, title: string): string {
  return pdfFromLines([title, "", ...tabTextLines(piece, naming)]);
}

export function pdfFromLines(lines: string[]): string {
  return simplePdf(lines);
}

export function svgFromLines(title: string, lines: string[]): string {
  const width = Math.max(320, ...lines.map((line) => 24 + line.length * 7), title.length * 8);
  const height = 48 + lines.length * 16;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="100%" height="100%" fill="#f6efe4"/>`,
    `<text x="12" y="22" font-family="sans-serif" font-size="16" fill="#3b2a1a">${escapeXml(title)}</text>`,
  ];
  lines.forEach((line, index) => {
    parts.push(
      `<text x="12" y="${44 + index * 16}" font-family="monospace" font-size="12" fill="#2a1c12">${escapeXml(line)}</text>`,
    );
  });
  parts.push("</svg>");
  return parts.join("");
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function simplePdf(lines: string[]): string {
  const content = lines
    .map((line, index) => `BT /F1 11 Tf 40 ${760 - index * 14} Td (${escapePdf(line)}) Tj ET`)
    .join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
  ];
  let offset = 9;
  const offsets = [0];
  let body = "%PDF-1.4\n";
  for (const object of objects) {
    offsets.push(offset);
    body += `${object}\n`;
    offset += object.length + 1;
  }
  const xref = offsets
    .map((value, index) => (index === 0 ? "0000000000 65535 f " : `${String(value).padStart(10, "0")} 00000 n `))
    .join("\n");
  return `${body}xref\n0 ${objects.length + 1}\n${xref}\ntrailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF`;
}

function escapePdf(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}

export function downloadText(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
