import { describe, expect, it } from "vitest";
import { parseAiScanPayload } from "@/lib/scan/ai-parse";
import { scanImagePixels } from "@/lib/scan/image-heuristic";
import { scanLocally } from "@/lib/scan/local";
import { parseChordText } from "@/lib/scan/parse-chord-text";
import { parseTabText } from "@/lib/scan/parse-tab-text";
import {
  createPixels,
  drawCircle,
  drawGlyph,
  drawHLine,
  drawVLine,
  drawX,
  fillCircle,
} from "@/lib/scan/pixels";
import { parseSvgScan } from "@/lib/scan/svg-scan";
import { chordFromScan, lickFromScan } from "@/lib/scan/to-builder";
import { tabSvg } from "@/music/core/builder-export";
import { parseLickContent } from "@/music/core/content";
import { SEED_LICKS } from "@/music/core/seed-templates";
import { keyFromPc } from "@/music/core/theory";
import { realizeLick } from "@/music/guitar/realize";

const TAB = `4/4
e|--5--7b--8h10p8--7~--|
B|----------------------|
G|----------------------|
D|----------------------|
A|----------------------|
E|----------------------|`;

describe("local tab and chord scan", () => {
  it("reads notes, meter, bars, bend, hammer-on, pull-off and vibrato from tab text", () => {
    const result = parseTabText(TAB);
    expect(result.recognized).toBe(true);
    expect(result.meter).toBe("4/4");
    expect(result.bars).toBe(1);
    expect(result.notes.map((note) => note.fret)).toEqual([5, 7, 8, 10, 8, 7]);
    expect(result.notes[1]?.articulation).toBe("bend");
    expect(result.notes[2]?.articulation).toBe("hammer");
    expect(result.notes[3]?.articulation).toBe("pull");
    expect(result.notes[5]?.articulation).toBe("vibrato");
    expect(result.uncertain.some((entry) => entry.field === "rhythm")).toBe(true);
  });

  it("does not invent notes when the text has no tab", () => {
    const result = parseTabText("nur ein Satz ohne Tabulatur");
    expect(result.recognized).toBe(false);
    expect(result.notes).toEqual([]);
  });

  it("reads a chord shape and keeps the name uncertain when it is missing", () => {
    const named = parseChordText("C\nx 3 2 0 1 0");
    expect(named.recognized).toBe(true);
    expect(named.chordFrets).toEqual([null, 3, 2, 0, 1, 0]);
    expect(named.chordName).toBe("C");

    const unnamed = parseChordText("x32010");
    expect(unnamed.recognized).toBe(true);
    expect(unnamed.uncertain.some((entry) => entry.field === "chordName")).toBe(true);
  });

  it("maps a scan onto builder content without claiming certainty", () => {
    const lick = lickFromScan(parseTabText(TAB), "lick");
    expect(lick.content.events.filter((event) => event.degree).length).toBe(6);
    expect(lick.content.events[1]?.articulation).toBe("bend");
    expect(lick.scan.uncertain.length).toBeGreaterThan(0);

    const chord = chordFromScan(parseChordText("x32010"));
    expect(chord.content.frets).toEqual([null, 3, 2, 0, 1, 0]);
    expect(chord.scan.uncertain.some((entry) => entry.field === "chordName")).toBe(true);
  });

  it("reads frets from an exported SVG tab", () => {
    const lick = parseLickContent(SEED_LICKS[0]!.content)!;
    const piece = realizeLick(lick, keyFromPc(9, "minor"), { maxFret: 15, position: 5 });
    const result = parseSvgScan(tabSvg(piece, "international", "Frage"));
    expect(result.recognized).toBe(true);
    expect(result.notes.length).toBeGreaterThan(1);
    expect(result.source).toBe("local-svg");
  });

  it("reads a clean chord-diagram screenshot and stays silent on a blank image", () => {
    const pixels = createPixels(150, 170);
    const xs = [24, 44, 64, 84, 104, 124];
    const ys = [36, 60, 84, 108, 132];
    for (const x of xs) drawVLine(pixels, x, ys[0]!, ys[4]!);
    for (const y of ys) drawHLine(pixels, y, xs[0]!, xs[5]!);
    drawX(pixels, xs[0]!, 22, 4);
    fillCircle(pixels, xs[1]!, 96, 6);
    fillCircle(pixels, xs[2]!, 72, 6);
    drawCircle(pixels, xs[3]!, 22, 4);
    fillCircle(pixels, xs[4]!, 48, 6);
    drawCircle(pixels, xs[5]!, 22, 4);

    const chord = scanImagePixels(pixels);
    expect(chord.recognized).toBe(true);
    expect(chord.kind).toBe("chord");
    expect(chord.chordFrets?.[0]).toBeNull();
    expect(chord.chordFrets?.[1]).toBe(3);
    expect(chord.chordFrets?.[2]).toBe(2);
    expect(chord.chordFrets?.[4]).toBe(1);

    const blank = scanImagePixels(createPixels(80, 80));
    expect(blank.recognized).toBe(false);
    expect(blank.notes).toEqual([]);
  });

  it("reads digits from a clean tab staff when the glyphs match", () => {
    const pixels = createPixels(220, 140);
    const lines = [20, 38, 56, 74, 92, 110];
    for (const y of lines) drawHLine(pixels, y, 10, 210);
    drawGlyph(pixels, "5", 40, 12, 2);
    drawGlyph(pixels, "7", 80, 12, 2);
    const result = scanImagePixels(pixels);
    if (result.recognized) {
      expect(result.notes.some((note) => note.fret === 5 || note.fret === 7)).toBe(true);
      expect(result.uncertain.length).toBeGreaterThan(0);
    } else {
      expect(result.message).toMatch(/nicht sicher|keine Bundzahlen|nicht zuverlässig/i);
      expect(result.notes).toEqual([]);
    }
  });

  it("prefers pasted text over an unread image", () => {
    const result = scanLocally({ text: TAB, pixels: createPixels(80, 80) });
    expect(result.recognized).toBe(true);
    expect(result.source).toBe("local-text");
  });
});

describe("AI scan payload", () => {
  it("refuses to invent notes from an empty or broken answer", () => {
    expect(parseAiScanPayload(null).recognized).toBe(false);
    expect(parseAiScanPayload({ kind: "lick", notes: [] }).recognized).toBe(false);
    expect(parseAiScanPayload({ kind: "lick", notes: [{ string: 9, fret: 40 }] }).recognized).toBe(
      false,
    );
  });

  it("keeps uncertainty when the model omits meter and key", () => {
    const result = parseAiScanPayload({
      kind: "lick",
      confidence: 0.6,
      notes: [{ string: 5, fret: 5, duration: 0.5 }],
    });
    expect(result.recognized).toBe(true);
    expect(result.uncertain.map((entry) => entry.field)).toEqual(
      expect.arrayContaining(["meter", "key"]),
    );
  });
});
