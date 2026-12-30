import { describe, expect, it } from "vitest";
import {
  THEORY_CHORDS,
  THEORY_CHORD_IDS,
  namedScaleSteps,
  triadFromString,
  triadsFromEachString,
} from "@/lib/theory-content";
import { keyFromPc, mustParseNote } from "@/music/core/theory";
import { pcAt } from "@/music/guitar/fretboard";

describe("theory content", () => {
  it("builds major and minor scales from whole and half steps", () => {
    const major = namedScaleSteps(mustParseNote("C"), "major", "international");
    expect(major.notes).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
    expect(major.steps.map((step) => step.label)).toEqual([
      "Ganzton",
      "Ganzton",
      "Halbton",
      "Ganzton",
      "Ganzton",
      "Ganzton",
      "Halbton",
    ]);

    const minor = namedScaleSteps(mustParseNote("A"), "naturalMinor", "international");
    expect(minor.notes).toEqual(["A", "B", "C", "D", "E", "F", "G"]);
    expect(minor.steps.map((step) => step.label)).toEqual([
      "Ganzton",
      "Halbton",
      "Ganzton",
      "Ganzton",
      "Halbton",
      "Ganzton",
      "Ganzton",
    ]);
  });

  it("lists the requested chord formulas", () => {
    expect(THEORY_CHORD_IDS).toEqual([
      "maj",
      "m",
      "maj7",
      "m7",
      "7",
      "dim",
      "sus2",
      "sus4",
      "power",
    ]);
    expect(THEORY_CHORDS.maj.formula).toEqual(["1", "3", "5"]);
    expect(THEORY_CHORDS.m.formula).toEqual(["1", "b3", "5"]);
    expect(THEORY_CHORDS.maj7.formula).toEqual(["1", "3", "5", "7"]);
    expect(THEORY_CHORDS.m7.formula).toEqual(["1", "b3", "5", "b7"]);
    expect(THEORY_CHORDS["7"].formula).toEqual(["1", "3", "5", "b7"]);
    expect(THEORY_CHORDS.dim.formula).toEqual(["1", "b3", "b5"]);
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
});
