import { describe, expect, it } from "vitest";
import { emptyChordContent } from "@/music/core/builder";
import {
  chordFromSaved,
  chordSpecLabel,
  contentFromDraft,
  emptyOwnDraft,
  ownDraftError,
  ownPracticeHref,
  sequenceKey,
} from "@/lib/own-progression";
import { decodeProgression, encodeProgression } from "@/lib/workspace-params";
import { buildPlan } from "@/music/core/progression";
import { keyFromPc, parseKeyId } from "@/music/core/theory";
import { realizeProgression } from "@/music/guitar/realize";

describe("own chord sequence", () => {
  it("starts with four empty placeholders and needs two filled chords", () => {
    const draft = emptyOwnDraft();
    expect(draft.slots).toHaveLength(4);
    expect(ownDraftError(draft)).toBe("Wähle mindestens zwei Akkorde.");
    draft.slots[0] = { chord: { root: "1", quality: "maj", beats: 4, position: 0 } };
    draft.slots[1] = { chord: { root: "5", quality: "maj", beats: 2, position: 5 } };
    expect(ownDraftError(draft)).toBe("Fülle jeden Platzhalter.");
    draft.slots = draft.slots.slice(0, 2);
    const content = contentFromDraft(draft);
    expect(content?.own).toBe(true);
    expect(content?.originalKey).toBe("C");
    expect(content?.chords).toHaveLength(2);
    expect(content?.chords[1]?.beats).toBe(2);
    expect(content?.chords[1]?.position).toBe(5);
  });

  it("keeps a saved grip exact and transposes the sequence with the exercise key", () => {
    const key = sequenceKey(0, "major");
    const saved = chordFromSaved(emptyChordContent(), key);
    expect(saved.frets).toEqual([null, 3, 2, 0, 1, 0]);
    expect(chordSpecLabel(saved, key, "international")).toBe("C");
    const content = {
      mode: "major" as const,
      own: true,
      originalKey: "C",
      chords: [
        saved,
        { root: "5" as const, quality: "maj" as const, beats: 4 as const, position: 0 },
      ],
    };
    const encoded = encodeProgression(content);
    expect(decodeProgression(encoded)).toEqual(content);
    const inC = realizeProgression(content, parseKeyId("C")!, {
      variant: "profi",
      meter: "4/4",
      barsPerChord: 2,
      maxFret: 15,
      position: 5,
    });
    expect(inC.segments[0]?.voicing.frets).toEqual([null, 3, 2, 0, 1, 0]);
    const inD = realizeProgression(content, parseKeyId("D")!, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    expect(inD.segments[0]?.resolved.root.letter).toBe(parseKeyId("D")!.tonic.letter);
    expect(inD.segments[0]?.voicing.frets).toEqual([null, 5, 4, 2, 3, 2]);
  });

  it("uses per-chord duration and ignores variant spice", () => {
    const plan = buildPlan(
      {
        mode: "major",
        own: true,
        originalKey: "C",
        chords: [
          { root: "1", quality: "maj", beats: 4, position: 0 },
          { root: "5", quality: "maj", beats: 0.5, position: 0 },
        ],
      },
      { variant: "aufgepeppt", meter: "4/4", barsPerChord: 2 },
    );
    expect(plan.variant).toBe("basis");
    expect(plan.segments[0]?.duration).toBe(4);
    expect(plan.segments[1]?.duration).toBe(0.5);
    expect(plan.segments[1]?.chord.quality).toBe("maj");
    expect(plan.totalBeats).toBe(8);
  });

  it("opens exercises in the sequence key without bpm or bars", () => {
    const content = contentFromDraft({
      title: "Eigene Akkordfolge",
      tonicPc: 9,
      mode: "minor",
      slots: [
        { chord: { root: "1", quality: "m", beats: 4, position: 0 } },
        { chord: { root: "b6", quality: "maj", beats: 4, position: 0 } },
      ],
    });
    expect(content).not.toBeNull();
    expect(ownPracticeHref(content!, keyFromPc(9, "minor"))).toContain("k=Am");
    expect(ownPracticeHref(content!, keyFromPc(9, "minor"))).not.toContain("bpm=");
    expect(ownPracticeHref(content!, keyFromPc(9, "minor"))).not.toContain("len=");
  });
});
