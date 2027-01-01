import { describe, expect, it } from "vitest";
import { emptyChordContent } from "@/music/core/builder";
import {
  addSequenceChord,
  basisChords,
  chordSpecFromContent,
  chordSpecLabel,
  removeLastSequenceChord,
  replaceSequenceChord,
  sequenceKey,
  sequencePracticeHref,
} from "@/lib/own-progression";
import { keyFromPc } from "@/music/core/theory";

describe("own chord sequence", () => {
  it("keeps the tonic fixed when the mode changes", () => {
    expect(sequenceKey("C", "minor").mode).toBe("minor");
    expect(sequenceKey("C", "minor").tonic.letter).toBe(0);
    expect(sequenceKey("Am", "major").mode).toBe("major");
  });

  it("turns the current chord into a degree of the fixed key", () => {
    const key = sequenceKey("C", "major");
    const spec = chordSpecFromContent(emptyChordContent(), key);
    expect(spec).toEqual({ root: "1", quality: "maj" });
    expect(chordSpecLabel(spec, key, "international")).toBe("C");
  });

  it("replaces and adds basis chords without changing the key", () => {
    const key = keyFromPc(0, "major");
    const start = { mode: "major" as const, chords: [{ root: "1" as const, quality: "maj" as const }] };
    const replaced = replaceSequenceChord(start, 0, basisChords("major")[3]!);
    expect(chordSpecLabel(replaced.chords[0]!, key, "international")).toBe("F");
    const added = addSequenceChord(replaced, basisChords("major")[4]!);
    expect(added.chords).toHaveLength(2);
    expect(chordSpecLabel(added.chords[1]!, key, "international")).toBe("G");
    expect(chordSpecLabel(basisChords("major")[1]!, key, "international")).toBe("Dm");
    expect(chordSpecLabel(basisChords("minor")[0]!, sequenceKey("Am", "minor"), "international")).toBe(
      "Am",
    );
    expect(removeLastSequenceChord(added).chords).toHaveLength(1);
  });

  it("opens exercises in the fixed key with bars and bpm", () => {
    expect(
      sequencePracticeHref({
        content: {
          mode: "minor",
          chords: [
            { root: "1", quality: "m" },
            { root: "b6", quality: "maj" },
          ],
        },
        keyId: "Am",
        bpm: 100,
        barsPerChord: 2,
      }),
    ).toBe("/?c=minor%7E1.m_b6.maj&k=Am&bpm=100&len=2");
  });
});
