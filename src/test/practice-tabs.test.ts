import { describe, expect, it } from "vitest";
import { bundledExercises } from "@/lib/bundled-exercises";
import { bundledTemplates } from "@/lib/bundled-templates";
import { melodyTemplate } from "@/lib/builder-practice";
import { parseChordContent } from "@/music/core/content";
import { SEED_CHORDS, SEED_PROGRESSIONS } from "@/music/core/seed-templates";
import { keyFromPc, noteId, notePc, parseKeyId } from "@/music/core/theory";
import {
  chordPracticeTabs,
  defaultPracticeTabRole,
  practiceTabRoles,
  progressionPracticeTabs,
  scalePracticeTabs,
  shownPracticePiece,
} from "@/music/guitar/practice-tabs";
import { realizeProgression } from "@/music/guitar/realize";
import { voicingFor } from "@/music/guitar/voicings";
import { buildTab } from "@/music/guitar/tab";
import { positionWindow } from "@/music/guitar/fretboard";

const setup = { maxFret: 15, position: 5 };
const am = parseKeyId("Am")!;

describe("practice tabs", () => {
  it("defaults to the backing tab when the progression has no fixed exercise notes", () => {
    const backing = realizeProgression(SEED_PROGRESSIONS[5]!.content, am, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      ...setup,
    });
    const tabs = progressionPracticeTabs({
      backing,
      melody: null,
      key: am,
      setup,
    });
    expect(tabs.uebung).toBeNull();
    expect(practiceTabRoles(tabs)).toEqual(["backing"]);
    expect(defaultPracticeTabRole(tabs)).toBe("backing");
    expect(shownPracticePiece(tabs, "uebung")).toBe(backing);
    expect(buildTab(backing).flatMap((bar) => bar.cells).length).toBeGreaterThan(0);
  });

  it("defaults to the Übungstab when a lick has fixed notes and keeps the backing switch", () => {
    const backing = realizeProgression(SEED_PROGRESSIONS[5]!.content, am, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      ...setup,
    });
    const melody = melodyTemplate(bundledTemplates(), "00000000-0000-4000-8000-000000000104");
    const tabs = progressionPracticeTabs({ backing, melody, key: am, setup });
    expect(tabs.uebung?.notes.length).toBeGreaterThan(1);
    expect(practiceTabRoles(tabs)).toEqual(["uebung", "backing"]);
    expect(defaultPracticeTabRole(tabs)).toBe("uebung");
    expect(shownPracticePiece(tabs, "backing")).toBe(backing);
    expect(shownPracticePiece(tabs, "uebung")).toBe(tabs.uebung);
  });

  it("builds a scale Übungstab and a tonic backing tab from the engine", () => {
    const tabs = scalePracticeTabs({
      key: am,
      scale: "naturalMinor",
      setup: { maxFret: 15, position: 0 },
    });
    expect(defaultPracticeTabRole(tabs)).toBe("uebung");
    expect(tabs.uebung?.notes.every((note) => note.role === "melody")).toBe(true);
    expect(tabs.backing?.notes.some((note) => note.role === "chord")).toBe(true);
    expect(buildTab(tabs.uebung!).flatMap((bar) => bar.cells).length).toBe(
      tabs.uebung!.notes.length,
    );
  });

  it("hides the scale Übungstab while a finding exercise is running", () => {
    const tabs = scalePracticeTabs({
      key: am,
      scale: "naturalMinor",
      setup: { maxFret: 15, position: 0 },
      kind: "strings",
    });
    expect(tabs.uebung).toBeNull();
    expect(defaultPracticeTabRole(tabs)).toBe("backing");
  });

  it("builds a chord Übungstab from the same voicing as the diagrams", () => {
    const key = keyFromPc(0, "major");
    const { voicing } = voicingFor(key.tonic, "maj", { maxFret: 15, position: 0, style: "full" });
    const tabs = chordPracticeTabs({
      key,
      quality: "maj",
      voicing,
      setup: { maxFret: 15, position: 0 },
    });
    expect(defaultPracticeTabRole(tabs)).toBe("uebung");
    const frets = new Set(tabs.uebung?.notes.map((note) => `${note.string}:${note.fret}`));
    voicing.frets.forEach((fret, string) => {
      if (fret !== null) expect(frets.has(`${string}:${fret}`)).toBe(true);
    });
  });

  it("realizes a stored builder chord as a tab", () => {
    const chord = parseChordContent(SEED_CHORDS[0]!.content);
    expect(chord).not.toBeNull();
    const tabs = chordPracticeTabs({
      key: keyFromPc(0, "major"),
      quality: chord!.quality,
      voicing: null,
      setup: { maxFret: 15, position: 0 },
      chord,
    });
    expect(tabs.uebung?.notes.length).toBeGreaterThan(2);
  });

  it("builds a dynamic root Übungstab from the current progression and Lage", () => {
    const backing = realizeProgression(SEED_PROGRESSIONS[5]!.content, am, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      ...setup,
    });
    const exercise = bundledExercises().find((entry) => entry.content.tone === "root");
    const tabs = progressionPracticeTabs({
      backing,
      melody: null,
      key: am,
      setup,
      exercise: exercise!,
    });
    expect(defaultPracticeTabRole(tabs)).toBe("uebung");
    expect(tabs.uebung?.notes.map((note) => noteId(note.note))).toEqual(["A", "F", "C", "G"]);
    const [low, high] = positionWindow(setup.position, setup.maxFret);
    for (const note of tabs.uebung!.notes) {
      expect(note.fret).toBeGreaterThanOrEqual(low);
      expect(note.fret).toBeLessThanOrEqual(high);
    }
  });

  it("uses the chord's own third, automatically minor or major", () => {
    const backing = realizeProgression(SEED_PROGRESSIONS[5]!.content, am, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      ...setup,
    });
    const exercise = bundledExercises().find((entry) => entry.title === "Lande auf der Terz");
    const tabs = progressionPracticeTabs({
      backing,
      melody: null,
      key: am,
      setup,
      exercise: exercise!,
    });
    expect(tabs.uebung?.notes.map((note) => noteId(note.note))).toEqual(["C", "A", "E", "B"]);
  });

  it("varies two-note pairs and alternates third with fifth", () => {
    const backing = realizeProgression(SEED_PROGRESSIONS[5]!.content, am, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      ...setup,
    });
    const pairExercise = bundledExercises().find((entry) => entry.title === "Zwei Töne verbinden");
    const pairTabs = progressionPracticeTabs({
      backing,
      melody: null,
      key: am,
      setup,
      exercise: pairExercise!,
    });
    const pairKeys = backing.segments.map((segment) =>
      pairTabs
        .uebung!.notes.filter((note) => note.segment === segment.index)
        .map((note) => noteId(note.note))
        .join("-"),
    );
    expect(new Set(pairKeys).size).toBeGreaterThan(1);

    const switchExercise = bundledExercises().find(
      (entry) => entry.title === "Terz und Quinte im Wechsel",
    );
    const switchTabs = progressionPracticeTabs({
      backing,
      melody: null,
      key: am,
      setup,
      exercise: switchExercise!,
    });
    const first = switchTabs.uebung!.notes.filter((note) => note.segment === 0);
    expect(first.map((note) => note.func)).toEqual(["b3", "5", "b3"]);
  });

  it("changes strings inside the Lage when the same role repeats", () => {
    const backing = realizeProgression(SEED_PROGRESSIONS[5]!.content, am, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      ...setup,
    });
    const exercise = bundledExercises().find((entry) => entry.content.tone === "root");
    const tabs = progressionPracticeTabs({
      backing,
      melody: null,
      key: am,
      setup,
      exercise: exercise!,
    });
    const strings = new Set(tabs.uebung!.notes.map((note) => note.string));
    expect(strings.size).toBeGreaterThan(1);
    expect(tabs.uebung!.notes.every((note) => notePc(note.note) === note.midi % 12)).toBe(true);
  });

  it("hides the chord Übungstab while a builder search exercise is running", () => {
    const key = keyFromPc(0, "major");
    const { voicing } = voicingFor(key.tonic, "maj", { maxFret: 15, position: 0, style: "full" });
    const tabs = chordPracticeTabs({
      key,
      quality: "maj",
      voicing,
      setup: { maxFret: 15, position: 0 },
      kind: "chord_builder",
    });
    expect(tabs.uebung).toBeNull();
    expect(defaultPracticeTabRole(tabs)).toBe("backing");
  });
});
