import { describe, expect, it } from "vitest";
import { emptyChordContent } from "@/music/core/builder";
import {
  addOwnSlot,
  chordFromSaved,
  chordSpecLabel,
  contentFromDraft,
  emptyOwnDraft,
  ownDraftBars,
  ownDraftError,
  ownPracticeHref,
  removeOwnSlot,
  sequenceKey,
} from "@/lib/own-progression";
import { lickBars, syncLickTiming, addNoteFromFret, emptyLickContent } from "@/music/core/builder";
import { ownSequenceBars } from "@/music/core/progression";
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
    expect(content?.meter).toBe("4/4");
    expect(content?.chords).toHaveLength(2);
    expect(content?.chords[1]?.beats).toBe(2);
    expect(content?.chords[1]?.position).toBe(5);
  });

  it("keeps a saved grip exact and transposes the sequence with the exercise key", () => {
    const key = sequenceKey(0, "major");
    const saved = chordFromSaved(emptyChordContent(), key);
    expect(saved.frets).toEqual([null, 3, 2, 0, 1, 0]);
    expect(saved.typeLabel).toBeUndefined();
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
      meter: "4/4",
      slots: [
        { chord: { root: "1", quality: "m", beats: 4, position: 0 } },
        { chord: { root: "b6", quality: "maj", beats: 4, position: 0 } },
      ],
    });
    expect(content).not.toBeNull();
    expect(ownPracticeHref(content!, keyFromPc(9, "minor"))).toContain("k=Am");
    expect(ownPracticeHref(content!, keyFromPc(9, "minor"))).not.toContain("bpm=");
    expect(ownPracticeHref(content!, keyFromPc(9, "minor"))).not.toContain("len=");
    expect(ownPracticeHref(content!, keyFromPc(9, "minor"), "6/8")).toContain("m=6%2F8");
    const sixEight = contentFromDraft({
      title: "Eigene Akkordfolge",
      tonicPc: 0,
      mode: "major",
      meter: "6/8",
      slots: [
        { chord: { root: "1", quality: "maj", beats: 3, position: 0 } },
        { chord: { root: "5", quality: "maj", beats: 3, position: 0 } },
      ],
    });
    expect(sixEight?.meter).toBe("6/8");
    expect(decodeProgression(encodeProgression(sixEight!))?.meter).toBe("6/8");
    expect(ownPracticeHref(sixEight!, keyFromPc(0, "major"))).toContain("m=6%2F8");
  });

  it("caps a sequence at twelve chords and removes a slot with the delete control", () => {
    let draft = emptyOwnDraft();
    for (let step = 0; step < 12; step++) draft = addOwnSlot(draft);
    expect(draft.slots).toHaveLength(12);
    expect(addOwnSlot(draft).slots).toHaveLength(12);
    draft = removeOwnSlot(draft, 0);
    expect(draft.slots).toHaveLength(11);
  });

  it("counts bars from chord duration in 4/4 and 6/8", () => {
    const draft = {
      ...emptyOwnDraft("major", 0, "4/4"),
      slots: [
        { chord: { root: "1" as const, quality: "maj" as const, beats: 4 as const, position: 0 } },
        { chord: { root: "5" as const, quality: "maj" as const, beats: 4 as const, position: 0 } },
      ],
    };
    expect(ownDraftBars(draft)).toBe(2);
    expect(ownDraftBars({ ...draft, meter: "6/8" })).toBe(3);
    const content = contentFromDraft(draft)!;
    expect(ownSequenceBars(content, "4/4")).toBe(2);
    expect(ownSequenceBars(content, "6/8")).toBe(3);
    const plan68 = buildPlan(content, { variant: "basis", meter: "6/8", barsPerChord: 1 });
    expect(plan68.bars).toBe(3);
    expect(plan68.totalBeats).toBe(9);
    const plan44 = buildPlan(content, { variant: "basis", meter: "4/4", barsPerChord: 1 });
    expect(plan44.bars).toBe(2);
    expect(plan44.totalBeats).toBe(8);
  });

  it("grows lick bars from the written duration", () => {
    const start = emptyLickContent("lick");
    expect(lickBars(start)).toBe(1);
    const grown = addNoteFromFret(start, keyFromPc(9, "minor"), { string: 5, fret: 5 }, 4);
    expect(lickBars(grown)).toBeGreaterThan(1);
    const sixEight = syncLickTiming({ ...emptyLickContent("solo"), meter: "6/8" });
    expect(sixEight.bars).toBe(6);
    expect(sixEight.beats).toBe(16);
    const back = syncLickTiming({ ...sixEight, meter: "4/4" });
    expect(lickBars(back)).toBe(4);
    const lickSix = syncLickTiming({ ...emptyLickContent("lick"), meter: "6/8" });
    expect(lickBars(lickSix)).toBe(2);
    expect(lickBars(syncLickTiming({ ...lickSix, meter: "4/4" }))).toBe(1);
  });
});
