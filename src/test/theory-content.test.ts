import { describe, expect, it } from "vitest";
import {
  INTERVAL_SEMITONES,
  THEORY_CHORDS,
  THEORY_CHORD_IDS,
  THEORY_DEFAULT_MODE,
  THEORY_DEFAULT_PC,
  THEORY_INTERVALS,
  diatonicTriads,
  fifthFretTable,
  formulaHint,
  intervalSemitoneHint,
  namedScaleSteps,
  triadFromString,
  triadsFromEachString,
  warpFifthMarkers,
} from "@/lib/theory-content";
import { keyFromPc, mustParseNote } from "@/music/core/theory";
import { pcAt } from "@/music/guitar/fretboard";

describe("theory content", () => {
  it("defaults the theory page to A minor", () => {
    expect(THEORY_DEFAULT_PC).toBe(9);
    expect(THEORY_DEFAULT_MODE).toBe("minor");
  });

  it("builds major and minor scales from whole and half steps", () => {
    const major = namedScaleSteps(mustParseNote("C"), "major", "international");
    expect(major.notes).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
    expect(major.steps.map((step) => step.label)).toEqual([
      "2 Halbtöne",
      "2 Halbtöne",
      "1 Halbton",
      "2 Halbtöne",
      "2 Halbtöne",
      "2 Halbtöne",
      "1 Halbton",
    ]);

    const minor = namedScaleSteps(mustParseNote("A"), "naturalMinor", "international");
    expect(minor.notes).toEqual(["A", "B", "C", "D", "E", "F", "G"]);
    expect(minor.steps.map((step) => step.label)).toEqual([
      "2 Halbtöne",
      "1 Halbton",
      "2 Halbtöne",
      "2 Halbtöne",
      "1 Halbton",
      "2 Halbtöne",
      "2 Halbtöne",
    ]);
  });

  it("counts fifth, minor third and major third in half steps", () => {
    expect(intervalSemitoneHint("5")).toBe("7 Halbtöne");
    expect(intervalSemitoneHint("b3")).toBe("3 Halbtöne");
    expect(intervalSemitoneHint("3")).toBe("4 Halbtöne");
    expect(intervalSemitoneHint("#4")).toBe("6 Halbtöne");
    expect(intervalSemitoneHint("b5")).toBe("6 Halbtöne");
  });

  it("lists both tritone names in the first interval table", () => {
    expect(THEORY_INTERVALS).toContain("#4");
    expect(THEORY_INTERVALS).toContain("b5");
    expect(INTERVAL_SEMITONES.filter((row) => row.semitones === 6).map((row) => row.name)).toEqual([
      "#4",
      "b5",
    ]);
    expect(formulaHint(["1", "3", "5"])).toBe("0 – 4 – 7 Halbtöne");
    expect(formulaHint(["1", "b3", "5", "b7"])).toBe("0 – 3 – 7 – 10 Halbtöne");
    expect(formulaHint(["1", "b3", "5", "b7"])).not.toMatch(/\bb3\b|\bb6\b|\bb7\b/);
  });

  it("lists the requested chord formulas", () => {
    expect(THEORY_CHORD_IDS).toEqual([
      "maj",
      "m",
      "sus2",
      "sus4",
      "power",
      "maj7",
      "m7",
      "7",
      "dim",
      "aug",
      "m7b5",
      "dim7",
      "add9",
    ]);
    expect(THEORY_CHORDS.maj.formula).toEqual(["1", "3", "5"]);
    expect(THEORY_CHORDS.m.formula).toEqual(["1", "b3", "5"]);
    expect(THEORY_CHORDS.maj7.formula).toEqual(["1", "3", "5", "7"]);
    expect(THEORY_CHORDS.m7.formula).toEqual(["1", "b3", "5", "b7"]);
    expect(THEORY_CHORDS["7"].formula).toEqual(["1", "3", "5", "b7"]);
    expect(THEORY_CHORDS.dim.formula).toEqual(["1", "b3", "b5"]);
    expect(THEORY_CHORDS.aug.formula).toEqual(["1", "3", "#5"]);
    expect(THEORY_CHORDS.sus2.formula).toEqual(["1", "2", "5"]);
    expect(THEORY_CHORDS.sus4.formula).toEqual(["1", "4", "5"]);
    expect(THEORY_CHORDS.power.formula).toEqual(["1", "5"]);
  });

  it("builds a major and minor triad from the fifth fret of every string", () => {
    for (const quality of ["maj", "m"] as const) {
      const triads = triadsFromEachString(quality, { naming: "international", maxFret: 15 });
      expect(triads).toHaveLength(6);
      for (const triad of triads) {
        expect(triad.tones).toHaveLength(3);
        const root = triad.tones.find((tone) => tone.interval === "1");
        expect(root).toMatchObject({ string: triad.string, fret: 5 });
        const pcs = new Set(triad.tones.map((tone) => pcAt(tone.string, tone.fret)));
        expect(pcs.size).toBe(3);
        expect(triad.rootName).toBe(
          namedScaleSteps(keyFromPc(pcAt(triad.string, 5), "major").tonic, "major", "international")
            .notes[0],
        );
      }
    }
    const aMajor = triadFromString(0, "maj", { naming: "international", maxFret: 15 });
    expect(aMajor?.chordName).toBe("A");
    const dMinor = triadFromString(1, "m", { naming: "international", maxFret: 15 });
    expect(dMinor?.chordName).toBe("Dm");
  });

  it("keeps every triad closed around the fifth fret so the diagram can fit", () => {
    for (const quality of ["maj", "m", "dim", "aug"] as const) {
      const triads = triadsFromEachString(quality, { naming: "international", maxFret: 15 });
      expect(triads).toHaveLength(6);
      for (const triad of triads) {
        const frets = triad.tones.map((tone) => tone.fret);
        expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(4);
        expect(triad.markers).toHaveLength(3);
        expect(triad.markers.every((marker) => marker.played)).toBe(true);
      }
    }
    const aDim = triadFromString(0, "dim", { naming: "international", maxFret: 15 });
    expect(aDim?.tones.map((tone) => tone.fret).sort((a, b) => a - b)).toEqual([1, 3, 5]);
  });

  it("shows the fifth-fret anchors and the G-B warp", () => {
    const table = fifthFretTable("international");
    expect(table[0]).toMatchObject({ open: "E", fifth: "A", twelfth: "E" });
    expect(table[3]).toMatchObject({ open: "G", fifth: "C", twelfth: "G" });
    const warp = warpFifthMarkers("international");
    expect(warp.map((marker) => `${marker.string}:${marker.fret}:${marker.label}`)).toEqual([
      "0:5:A",
      "1:7:7",
      "3:5:C",
      "4:8:7",
    ]);
  });

  it("harmonizes A minor into the guest chords", () => {
    const chords = diatonicTriads(keyFromPc(9, "minor"), "international");
    expect(chords.map((row) => row.chord)).toEqual(["Am", "Bdim", "C", "Dm", "Em", "F", "G"]);
    expect(chords[0]).toMatchObject({ roman: "i", notes: "A C E" });
  });
});
