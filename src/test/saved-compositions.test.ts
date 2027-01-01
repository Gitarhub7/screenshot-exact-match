import { beforeEach, describe, expect, it } from "vitest";
import { emptyChordContent, emptyLickContent } from "@/music/core/builder";
import {
  compositionOwnerId,
  deleteComposition,
  loadSavedCompositions,
  readCompositionDrafts,
  saveComposition,
  writeCompositionDrafts,
} from "@/lib/saved-compositions";
import { decodeRootOverrides, encodeRootOverrides } from "@/lib/workspace-params";
import { parseChordSymbol } from "@/music/core/theory";
import { voicingFor } from "@/music/guitar/voicings";
import { mustParseNote } from "@/music/core/theory";

describe("saved compositions", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("stores drafts and library items per owner", () => {
    const owner = compositionOwnerId(undefined);
    const drafts = {
      lick: { title: "Abendlick", content: emptyLickContent("lick") },
      solo: { title: "Eigenes Solo", content: emptyLickContent("solo") },
      akkord: {
        title: "Eigenes Akkord",
        content: emptyChordContent(),
        sequence: {
          title: "Eigene Akkordfolge",
          keyId: "C",
          content: { mode: "major" as const, chords: [{ root: "1" as const, quality: "maj" as const }] },
          barsPerChord: 1 as const,
          bpm: 90,
        },
      },
    };
    writeCompositionDrafts(owner, drafts);
    expect(readCompositionDrafts(owner, drafts).lick.title).toBe("Abendlick");
    expect(readCompositionDrafts(owner, drafts).akkord.sequence?.keyId).toBe("C");

    const saved = saveComposition(owner, {
      kind: "lick",
      title: "Abendlick",
      lick: emptyLickContent("lick"),
    });
    expect(loadSavedCompositions(undefined)[0]?.id).toBe(saved.id);
    deleteComposition(owner, saved.id);
    expect(loadSavedCompositions(undefined)).toEqual([]);
  });

  it("moves guest library items onto the signed-in owner", () => {
    saveComposition("guest", {
      kind: "akkord",
      title: "C5",
      chord: { ...emptyChordContent(), quality: "5" },
    });
    const loaded = loadSavedCompositions("user-1");
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.title).toBe("C5");
    expect(loadSavedCompositions(undefined)).toEqual([]);
  });
});

describe("power chords and free roots", () => {
  it("parses power symbols and finds a two-string voicing", () => {
    expect(parseChordSymbol("E5")?.quality).toBe("5");
    expect(parseChordSymbol("A5")?.quality).toBe("5");
    const { voicing, quality } = voicingFor(mustParseNote("E"), "5", {
      maxFret: 15,
      position: 0,
      style: "full",
    });
    expect(quality).toBe("5");
    expect(voicing.strings).toBeGreaterThanOrEqual(2);
  });

  it("encodes free root overrides", () => {
    expect(encodeRootOverrides({ 0: "b3", 2: "5" })).toBe("0.b3_2.5");
    expect(decodeRootOverrides("0.b3_2.5")).toEqual({ 0: "b3", 2: "5" });
  });
});
