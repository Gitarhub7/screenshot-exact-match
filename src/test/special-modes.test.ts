import { describe, expect, it } from "vitest";
import { readShowSpecialModes } from "@/lib/special-modes";
import {
  SPECIAL_CHORD_QUALITY_IDS,
  SPECIAL_SCALE_IDS,
  parseChordSymbol,
  scaleNotes,
  visibleChordQualityIds,
  visibleScaleIds,
  mustParseNote,
  noteId,
} from "@/music/core/theory";

const names = (notes: { letter: number; acc: number }[]) => notes.map(noteId).join(" ");

describe("special modes", () => {
  it("hides church modes, melodic minor and matching chords until the profile switch is on", () => {
    expect(visibleScaleIds(false)).toEqual(
      visibleScaleIds(true).filter((id) => !(SPECIAL_SCALE_IDS as readonly string[]).includes(id)),
    );
    expect(visibleScaleIds(false)).not.toContain("dorian");
    expect(visibleScaleIds(false)).not.toContain("melodicMinor");
    expect(visibleScaleIds(true)).toContain("dorian");
    expect(visibleScaleIds(true)).toContain("melodicMinor");
    expect(visibleChordQualityIds(false)).not.toContain("mMaj7");
    expect(visibleChordQualityIds(false)).not.toContain("maj7#11");
    expect(visibleChordQualityIds(true)).toEqual(
      expect.arrayContaining([...SPECIAL_CHORD_QUALITY_IDS]),
    );
  });

  it("defaults the profile switch to off", () => {
    expect(readShowSpecialModes(null)).toBe(false);
    expect(readShowSpecialModes({})).toBe(false);
    expect(readShowSpecialModes({ show_special_modes: false })).toBe(false);
    expect(readShowSpecialModes({ show_special_modes: true })).toBe(true);
  });

  it("spells the hidden scales and chords", () => {
    expect(names(scaleNotes(mustParseNote("D"), "dorian"))).toBe("D E F G A B C");
    expect(names(scaleNotes(mustParseNote("A"), "melodicMinor"))).toBe("A B C D E F# G#");
    expect(parseChordSymbol("AmMaj7")?.quality).toBe("mMaj7");
    expect(parseChordSymbol("Cmaj7#11")?.quality).toBe("maj7#11");
  });
});
