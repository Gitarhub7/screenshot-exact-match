import { describe, expect, it } from "vitest";
import {
  addNoteFromFret,
  changeLickMeter,
  emptyChordContent,
  emptyLickContent,
  lickBars,
  setLickBars,
  syncLickTiming,
} from "@/music/core/builder";
import { keyFromPc } from "@/music/core/theory";
import {
  compactSongContent,
  emptySongContent,
  emptySongSection,
  sectionBars,
  snapshotTrackFromLibrary,
  songAudioEvents,
  songExportText,
  songHasPlayableTrack,
  trackBars,
  transposeSong,
} from "@/lib/song";
import { emptyOwnDraft, contentFromDraft } from "@/lib/own-progression";
import { realizeLick } from "@/music/guitar/realize";

describe("melody bar length", () => {
  it("keeps a chosen lick length of three bars", () => {
    const next = setLickBars(emptyLickContent("lick"), 3);
    expect(lickBars(next)).toBe(3);
    expect(realizeLick(next, keyFromPc(9, "minor"), { maxFret: 15, position: 5 }).totalBeats).toBe(12);
  });

  it("keeps a manual solo length of eight bars", () => {
    const next = setLickBars(emptyLickContent("solo"), 8);
    expect(lickBars(next)).toBe(8);
    expect(next.beats).toBe(32);
  });

  it("grows the bar count instead of cutting notes past the chosen length", () => {
    const short = setLickBars(emptyLickContent("lick"), 1);
    const grown = addNoteFromFret(short, keyFromPc(9, "minor"), { string: 5, fret: 5 }, 4);
    expect(lickBars(grown)).toBeGreaterThan(1);
    expect(grown.events).toHaveLength(short.events.length + 1);
  });

  it("recomputes bars when the meter changes and keeps the notes", () => {
    const three = setLickBars(emptyLickContent("lick"), 3);
    const sixEight = changeLickMeter(three, "6/8");
    expect(sixEight.events).toEqual(three.events);
    expect(lickBars(sixEight)).toBe(4);
    const back = changeLickMeter(sixEight, "4/4");
    expect(back.events).toEqual(three.events);
    expect(lickBars(back)).toBe(3);
    const solo = syncLickTiming({ ...emptyLickContent("solo"), meter: "6/8" });
    expect(solo.bars).toBe(6);
    expect(solo.beats).toBe(16);
  });
});

describe("song model", () => {
  const setup = { maxFret: 15, position: 5 };

  function filledSong() {
    const song = emptySongContent();
    const intro = song.sections[0]!;
    intro.tracks = [
      snapshotTrackFromLibrary({
        kind: "riff",
        title: "Intro-Riff",
        lick: setLickBars(emptyLickContent("riff"), 2),
        repeats: 2,
      }),
    ];
    const verse = emptySongSection("Verse");
    verse.strumming = "↓ ↑ ×";
    verse.dynamics = "leise";
    verse.note = "erste Zeile";
    verse.repeats = 2;
    const draft = emptyOwnDraft("minor", 9, "4/4");
    draft.slots = [
      { chord: { root: "1", quality: "m", beats: 4, position: 0 } },
      { chord: { root: "6", quality: "maj", beats: 4, position: 0 } },
    ];
    verse.tracks = [
      snapshotTrackFromLibrary({
        kind: "folge",
        title: "Verse-Folge",
        sequence: contentFromDraft(draft)!,
        sequenceKeyId: "Am",
        repeats: 2,
      }),
      snapshotTrackFromLibrary({
        kind: "lick",
        title: "Verse-Lick",
        lick: setLickBars(emptyLickContent("lick"), 4),
        repeats: 1,
      }),
    ];
    song.sections = [intro, verse];
    return song;
  }

  it("uses the longest track span for the section and repeats the section", () => {
    const song = filledSong();
    const verse = song.sections[1]!;
    expect(trackBars(verse.tracks[0]!, "4/4")).toBe(2);
    expect(sectionBars(verse, "4/4")).toBe(4);
    const audio = songAudioEvents(song, setup);
    expect(audio.events.length).toBeGreaterThan(0);
    expect(audio.events.every((event) => event.instrument === "guitar")).toBe(true);
    expect(audio.totalBeats).toBe((2 * 2 + 4 * 2) * 4);
  });

  it("writes song header, sections, tracks, strumming, dynamics and notes", () => {
    const text = songExportText("Nachtfahrt", filledSong(), "international", setup);
    expect(text).toContain("Nachtfahrt");
    expect(text).toContain("Tonart:");
    expect(text).toContain("BPM:");
    expect(text).toContain("Taktart: 4/4");
    expect(text).toContain("Intro");
    expect(text).toContain("Verse");
    expect(text).toContain("Riff · Intro-Riff");
    expect(text).toContain("Akkordfolge · Verse-Folge");
    expect(text).toContain("Lick · Verse-Lick");
    expect(text).toContain("Strumming: ↓ ↑ ×");
    expect(text).toContain("Dynamik: leise");
    expect(text).toContain("Notiz: erste Zeile");
  });

  it("transposes tracks with the song key and keeps a free chord type label", () => {
    const song = emptySongContent();
    song.sections[0]!.tracks = [
      snapshotTrackFromLibrary({
        kind: "akkord",
        title: "Holzgriff",
        chord: { ...emptyChordContent(), originalKey: "C", typeLabel: "Klangholz" },
      }),
      snapshotTrackFromLibrary({
        kind: "lick",
        title: "Am-Lick",
        lick: emptyLickContent("lick"),
      }),
    ];
    const moved = transposeSong(song, keyFromPc(4, "minor"));
    const text = songExportText("Wechsel", moved, "international", setup);
    expect(text).toContain("E-Moll");
    expect(text).toContain("Klangholz");
    expect(moved.sections[0]?.tracks[0]?.chord?.typeLabel).toBe("Klangholz");
    expect(moved.sections[0]?.tracks[0]?.chord?.frets).toEqual(emptyChordContent().frets);
  });

  it("drops empty tracks and refuses a song without a valid track", () => {
    const song = emptySongContent();
    expect(songHasPlayableTrack(song)).toBe(false);
    song.sections[0]!.tracks = [{ id: "x", kind: "lick", title: "", repeats: 1 }];
    expect(compactSongContent(song).sections[0]?.tracks).toEqual([]);
  });
});
