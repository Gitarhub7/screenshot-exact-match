import { describe, expect, it } from "vitest";
import { APP_NAME, NAV_ITEMS } from "@/config/app";
import { areaProgress, resolveDashboardPractice } from "@/lib/dashboard";
import { afterAuthPath, loginLeadForPath, sanitizeNextPath } from "@/lib/session";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { colors, semantic, tokens } from "@/design/tokens";
import { webTokenCss } from "@/design/web-css";
import { bundledExercises } from "@/lib/bundled-exercises";
import { fretboardExercisesFromCatalog } from "@/lib/exercise-catalog";
import { bundledTemplates, DEFAULT_KEY_ID, DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import {
  guestExercisePool,
  isFreeExercise,
  nextOpenExercise,
  practiceExercisePair,
  rankExercises,
} from "@/lib/exercises";
import { DEFAULT_FRETBOARD_LAYERS, filterFretMarkers } from "@/lib/fretboard-layers";
import { lageFromView, panNeckView, viewForLage, zoomNeckView } from "@/lib/neck-view";
import { DEFAULT_LOOP_SETTINGS, readLoopSettings, writeLoopSettings } from "@/lib/loop-settings";
import {
  contentWithQualities,
  deleteProgression,
  saveProgression,
  readSavedProgressions,
  updateProgression,
} from "@/lib/saved-progressions";
import {
  FRETBOARD_EXERCISES,
  exerciseSemitones,
  fretboardExercisePair,
  orderedFretboardExercises,
  practiceRoots,
  stringWalkFrets,
} from "@/lib/fretboard-exercises";
import {
  progressionChordLine,
  progressionClosedLabel,
  progressionOptionLabel,
  progressionRomanLabel,
} from "@/lib/progressions";
import { progressionTemplates } from "@/lib/templates";
import { SEED_EXERCISES, SEED_PROGRESSIONS } from "@/music/core/seed-templates";
import { VARIANTS, clampBpm, MAX_BPM, MIN_BPM } from "@/music/core/progression";
import {
  allKeys,
  chordRolePc,
  chordSymbol,
  formatKey,
  formatNote,
  keyId,
  mustParseNote,
  notePc,
  parseKeyId,
  resolveNaming,
} from "@/music/core/theory";
import { GUITAR_TYPES, availablePositions, clampMaxFret } from "@/music/guitar/fretboard";
import { realizeProgression } from "@/music/guitar/realize";
import { buildTab, chordFocus, scaleMarkers } from "@/music/guitar/tab";
import { voicingFor } from "@/music/guitar/voicings";
import { backingAudioEvents, guitarAudioEvents } from "@/music/audio/schedule";
import { pitchAt } from "@/music/guitar/fretboard";

describe("shared design and naming", () => {
  it("keeps the product name and navigation labels in one place", () => {
    expect(APP_NAME).toBe("Gitarhub");
    expect(NAV_ITEMS.map((item) => item.to)).toEqual([
      "/",
      "/theorie",
      "/komposition",
      "/dashboard",
    ]);
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      "Übungen",
      "Theorie",
      "Komposition",
      "Dashboard",
    ]);
  });

  it("exposes semantic music colors and maps them to CSS variables", () => {
    expect(semantic.root).toBe(colors.primary);
    expect(tokens.semantic.target).toBe(colors.target);
    const css = webTokenCss();
    expect(css).toContain(`--primary: ${colors.primary}`);
    expect(css).toContain(`--success: ${colors.success}`);
    expect(css).toContain(`--warning: ${colors.warning}`);
    expect(css).toContain(`--error: ${colors.error}`);
    expect(css).toContain(`--played: ${colors.played}`);
    expect(css).toContain(`--extra-tone: ${colors.extraTone}`);
    const sheet = readFileSync(resolve("src/design/tokens.css"), "utf8");
    expect(sheet).toContain(`--primary: ${colors.primary}`);
    expect(sheet).toContain(`--success: ${colors.success}`);
    expect(sheet).toContain(`--warning: ${colors.warning}`);
  });
});

describe("guitar defaults and naming", () => {
  it("uses fret 15 for western and 22 for electric guitars", () => {
    expect(GUITAR_TYPES.western.defaultMaxFret).toBe(15);
    expect(GUITAR_TYPES.electric.defaultMaxFret).toBe(22);
    expect(clampMaxFret(9)).toBe(12);
    expect(clampMaxFret(30)).toBe(24);
  });

  it("defaults to international B and Bb, and still supports German H and B", () => {
    expect(formatNote(mustParseNote("B"))).toBe("B");
    expect(formatNote(mustParseNote("Bb"))).toBe("Bb");
    expect(formatNote(mustParseNote("B"), "german")).toBe("H");
    expect(formatNote(mustParseNote("Bb"), "german")).toBe("B");
    expect(resolveNaming(undefined)).toBe("international");
    expect(resolveNaming("german")).toBe("german");
    expect(keyId(allKeys("minor")[0]!)).toBe("Cm");
    expect(keyId(allKeys("minor")[11]!)).toBe("Bm");
  });
});

describe("library and fretboard stay inside the maximum fret", () => {
  it("never marks a scale note above the maximum fret", () => {
    for (const maxFret of [12, 15, 22]) {
      for (const key of allKeys("major")) {
        const markers = scaleMarkers(key, "major", {
          labels: "notes",
          naming: "german",
          maxFret,
          position: null,
        });
        expect(markers.length).toBeGreaterThan(0);
        for (const marker of markers) {
          expect(marker.fret).toBeLessThanOrEqual(maxFret);
          expect(marker.midi).toBe(pitchAt(marker.string, marker.fret));
        }
      }
    }
  });

  it("offers higher positions only when the maximum fret allows them", () => {
    expect(availablePositions(15).includes(12)).toBe(true);
    expect(availablePositions(15).includes(14)).toBe(false);
    expect(availablePositions(22).includes(19)).toBe(true);
  });

  it("uses the fourth as target tone when the next chord is a sus4", () => {
    const template = SEED_PROGRESSIONS[0]!;
    const piece = realizeProgression(template.content, allKeys("major")[0]!, {
      variant: "aufgepeppt",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    const next = piece.segments[1];
    expect(next?.resolved.quality).toBe("sus4");
    const focus = chordFocus(piece, 0, {
      labels: "intervals",
      naming: "german",
      targetRole: "third",
    });
    expect(focus.targetLabel).toBe("4");
  });

  it("names the third of Am F C G as C A E B", () => {
    const piece = realizeProgression(SEED_PROGRESSIONS[5]!.content, parseKeyId("Am")!, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    expect(
      piece.segments.map((segment) => ({
        chord: chordSymbol(segment.resolved.root, segment.resolved.quality, "international"),
        third: chordRolePc(segment.resolved.root, segment.resolved.quality, "third"),
      })),
    ).toEqual([
      { chord: "Am", third: 0 },
      { chord: "F", third: 9 },
      { chord: "C", third: 4 },
      { chord: "G", third: 11 },
    ]);
  });
});

describe("simplified chord quality", () => {
  it("shows and plays the same quality that the voicing search actually used", () => {
    const qualities = ["maj7", "m7", "dim7", "add9", "7"] as const;
    for (const quality of qualities) {
      const template = { mode: "major" as const, chords: [{ root: "1" as const, quality }] };
      for (const maxFret of [12, 15, 22]) {
        for (const position of availablePositions(maxFret)) {
          const piece = realizeProgression(template, allKeys("major")[0]!, {
            variant: "basis",
            meter: "4/4",
            barsPerChord: 1,
            maxFret,
            position,
          });
          const segment = piece.segments[0]!;
          const requested = voicingFor(mustParseNote("C"), quality, {
            maxFret,
            position,
            style: "full",
          });
          expect(segment.chord.quality).toBe(requested.quality);
          expect(segment.resolved.quality).toBe(requested.quality);
          const chordPcs = new Set(segment.resolved.notes.map(notePc));
          for (const note of piece.notes.filter((entry) => entry.role === "chord")) {
            expect(chordPcs.has(note.midi % 12)).toBe(true);
            expect(note.fret).toBeLessThanOrEqual(maxFret);
          }
        }
      }
    }
  });
});

describe("tab, fretboard, audio and backing track", () => {
  it("keeps tab, fretboard and guitar audio on the same events after transposition", () => {
    const template = SEED_PROGRESSIONS[0]!;
    for (const key of allKeys("major")) {
      for (const { id: variant } of VARIANTS) {
        const piece = realizeProgression(template.content, key, {
          variant,
          meter: "4/4",
          barsPerChord: 1,
          maxFret: 15,
          position: variant === "profi" ? 5 : 0,
        });
        const audio = guitarAudioEvents(piece);
        const tab = buildTab(piece).flatMap((bar) => bar.cells);
        expect(audio.map((event) => event.midi)).toEqual(piece.notes.map((note) => note.midi));
        expect(tab.map((cell) => cell.midi).sort()).toEqual(
          audio.map((event) => event.midi).sort(),
        );
        const focus = chordFocus(piece, 0, {
          labels: "notes",
          naming: "german",
          targetRole: "third",
        });
        for (const note of piece.notes.filter((entry) => entry.segment === 0)) {
          expect(focus.markers.some((marker) => marker.played && marker.midi === note.midi)).toBe(
            true,
          );
        }
      }
    }
  });

  it("builds backing events in every key without changing tempo-related beat length", () => {
    const template = SEED_PROGRESSIONS[5]!;
    const lengths = allKeys("minor").map((key) => {
      const piece = realizeProgression(template.content, key, {
        variant: "basis",
        meter: "4/4",
        barsPerChord: 1,
        maxFret: 15,
        position: 0,
      });
      const backing = backingAudioEvents(piece);
      expect(backing.length).toBeGreaterThan(0);
      expect(
        backing.every((event) => event.time >= 0 && event.time < piece.totalBeats + 1e-6),
      ).toBe(true);
      return piece.totalBeats;
    });
    expect(new Set(lengths).size).toBe(1);
  });

  it("clamps tempo independently of key", () => {
    expect(clampBpm(10)).toBe(MIN_BPM);
    expect(clampBpm(400)).toBe(MAX_BPM);
    expect(clampBpm(96)).toBe(96);
  });
});

describe("guest workspace defaults and practice rules", () => {
  it("opens guests on the A minor scale progression Am – F – C – G", () => {
    const templates = bundledTemplates();
    const progression = progressionTemplates(templates).find(
      (entry) => entry.template.id === DEFAULT_PROGRESSION_ID,
    );
    const key = parseKeyId(DEFAULT_KEY_ID);
    expect(progression?.content.mode).toBe("minor");
    expect(key).not.toBeNull();
    expect(formatKey(key!, "international")).toBe("A-Moll");
    const piece = realizeProgression(progression!.content, key!, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    expect(
      piece.segments.map((segment) =>
        chordSymbol(segment.resolved.root, segment.resolved.quality, "international"),
      ),
    ).toEqual(["Am", "F", "C", "G"]);
  });

  it("labels every progression dropdown entry with its mode", () => {
    expect(progressionOptionLabel(SEED_PROGRESSIONS[0]!.content, SEED_PROGRESSIONS[0]!.title)).toBe(
      "Dur",
    );
    expect(progressionOptionLabel(SEED_PROGRESSIONS[5]!.content, SEED_PROGRESSIONS[5]!.title)).toBe(
      "Moll",
    );
    expect(
      progressionOptionLabel(SEED_PROGRESSIONS[13]!.content, SEED_PROGRESSIONS[13]!.title),
    ).toBe("Helle Doppelschleife · Dur");
  });

  it("shows key-specific chord names for the practice dropdown", () => {
    expect(progressionRomanLabel(SEED_PROGRESSIONS[5]!.content)).toBe("i – VI – III – VII");
    expect(
      progressionChordLine(SEED_PROGRESSIONS[5]!.content, parseKeyId("Am")!, "international"),
    ).toBe("Am – F – C – G");
    expect(
      progressionChordLine(SEED_PROGRESSIONS[5]!.content, parseKeyId("Em")!, "international"),
    ).toBe("Em – C – G – D");
  });

  it("puts only the concrete chords in the closed practice dropdown", () => {
    expect(progressionOptionLabel(SEED_PROGRESSIONS[6]!.content, SEED_PROGRESSIONS[6]!.title)).toBe(
      "Moll",
    );
    expect(
      progressionClosedLabel(
        SEED_PROGRESSIONS[6]!.content,
        parseKeyId("Am")!,
        "international",
        SEED_PROGRESSIONS[6]!.title,
      ),
    ).toBe("Am – Dm – E – E");
    expect(
      progressionClosedLabel(
        SEED_PROGRESSIONS[6]!.content,
        parseKeyId("Em")!,
        "international",
        SEED_PROGRESSIONS[6]!.title,
      ),
    ).toBe("Em – Am – B – B");
    expect(
      progressionClosedLabel(
        SEED_PROGRESSIONS[13]!.content,
        parseKeyId("C")!,
        "international",
        SEED_PROGRESSIONS[13]!.title,
      ),
    ).toBe("C – G – Am – F – C – G – F – G");
  });

  it("updates realized chords, diagrams and fretboard limits when control-bar values change", () => {
    const template = SEED_PROGRESSIONS[0]!;
    const cMajor = realizeProgression(template.content, allKeys("major")[0]!, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    const gMajor = realizeProgression(template.content, allKeys("major")[7]!, {
      variant: "aufgepeppt",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 12,
      position: 5,
    });
    expect(
      cMajor.segments.map((segment) =>
        chordSymbol(segment.resolved.root, segment.resolved.quality, "international"),
      ),
    ).toEqual(["C", "G", "Am", "F"]);
    expect(
      gMajor.segments.map((segment) =>
        chordSymbol(segment.resolved.root, segment.resolved.quality, "international"),
      ),
    ).not.toEqual(
      cMajor.segments.map((segment) =>
        chordSymbol(segment.resolved.root, segment.resolved.quality, "international"),
      ),
    );
    expect(
      gMajor.segments.some(
        (segment) => segment.resolved.quality !== "maj" && segment.resolved.quality !== "m",
      ),
    ).toBe(true);
    for (const note of gMajor.notes) expect(note.fret).toBeLessThanOrEqual(12);
    const focus = chordFocus(gMajor, 0, {
      labels: "notes",
      naming: "international",
      targetRole: "third",
    });
    for (const marker of focus.markers) expect(marker.fret).toBeLessThanOrEqual(12);
  });

  it("keeps fretboard layers independently toggleable and hides played notes by default", () => {
    const template = SEED_PROGRESSIONS[5]!;
    const piece = realizeProgression(template.content, parseKeyId("Am")!, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    const focus = chordFocus(piece, 0, {
      labels: "notes",
      naming: "international",
      targetRole: "third",
    });
    expect(DEFAULT_FRETBOARD_LAYERS.played).toBe(false);
    const defaults = filterFretMarkers(focus.markers, DEFAULT_FRETBOARD_LAYERS);
    expect(defaults.some((marker) => marker.played)).toBe(false);
    expect(defaults.some((marker) => marker.kind === "root" || marker.kind === "tone")).toBe(true);
    expect(defaults.some((marker) => marker.kind === "scale")).toBe(true);
    const playedOnly = filterFretMarkers(focus.markers, {
      root: false,
      tone: false,
      scale: false,
      target: false,
      played: true,
    });
    expect(playedOnly.length).toBeGreaterThan(0);
    expect(playedOnly.every((marker) => marker.played)).toBe(true);
    const noRoot = filterFretMarkers(focus.markers, {
      ...DEFAULT_FRETBOARD_LAYERS,
      root: false,
    });
    const roots = focus.markers.filter((marker) => marker.kind === "root");
    expect(roots.length).toBeGreaterThan(0);
    expect(
      roots.every((root) => {
        const shown = noRoot.find(
          (marker) => marker.string === root.string && marker.fret === root.fret,
        );
        return shown?.kind === "tone";
      }),
    ).toBe(true);
    const noChord = filterFretMarkers(focus.markers, {
      ...DEFAULT_FRETBOARD_LAYERS,
      root: false,
      tone: false,
    });
    expect(
      noChord.every((marker) => marker.kind === "scale" || marker.target || marker.played),
    ).toBe(true);
    expect(
      roots.every((root) => {
        const shown = noChord.find(
          (marker) => marker.string === root.string && marker.fret === root.fret,
        );
        return shown?.kind === (root.inScale ? "scale" : root.target ? root.kind : undefined);
      }),
    ).toBe(true);
  });

  it("assigns existing exercises to levels, keeps chronological order and applies the free rule", () => {
    const ranked = rankExercises(bundledExercises());
    expect(ranked.length).toBeGreaterThanOrEqual(30);
    expect(ranked.map((entry) => entry.title).slice(0, 4)).toEqual([
      "Grundton als Anker",
      "Ein Ton pro Takt",
      "Grundton und Quinte",
      "Lande auf der Terz",
    ]);
    expect(ranked.find((entry) => entry.title === "Lande auf der Terz")?.level).toBe(2);
    expect(ranked.find((entry) => entry.title === "Drei Töne, viel Luft")?.level).toBe(3);
    expect(SEED_EXERCISES).toHaveLength(8);
    expect(
      ranked.every((entry, index) => index === 0 || entry.level >= ranked[index - 1]!.level),
    ).toBe(true);
    const free = ranked.filter((entry) => isFreeExercise(entry));
    expect(free.map((entry) => entry.title)).toEqual([
      "Grundton als Anker",
      "Lande auf der Terz",
      "Drei Töne, viel Luft",
      "Quinte als offene Frage",
    ]);
    expect(nextOpenExercise(ranked, new Set(), false)?.title).toBe("Grundton als Anker");
    expect(isFreeExercise(ranked.find((entry) => entry.title === "Ein Ton pro Takt")!)).toBe(false);
    expect(isFreeExercise(ranked.find((entry) => entry.title === "Septime als Farbe")!)).toBe(
      false,
    );
    const guestPool = guestExercisePool(ranked);
    expect(guestPool).toHaveLength(4);
    expect(guestPool.map((entry) => entry.level)).toEqual([1, 2, 3, 4]);
    expect(practiceExercisePair(guestPool, new Set()).map((entry) => entry.title)).toEqual([
      "Grundton als Anker",
      "Lande auf der Terz",
    ]);
    expect(
      practiceExercisePair(guestPool, new Set(["00000000-0000-4000-8000-000000000202"])).map(
        (entry) => entry.title,
      ),
    ).toEqual(["Lande auf der Terz", "Drei Töne, viel Luft"]);
    expect(practiceExercisePair(ranked, new Set()).map((entry) => entry.title)).toEqual([
      "Grundton als Anker",
      "Ein Ton pro Takt",
    ]);
  });

  it("shows three extra frets on the practice fretboard without going past the maximum", () => {
    const piece = realizeProgression(SEED_PROGRESSIONS[5]!.content, parseKeyId("Am")!, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    const base = chordFocus(piece, 0, {
      labels: "notes",
      naming: "international",
      targetRole: "third",
    });
    const extended = chordFocus(piece, 0, {
      labels: "notes",
      naming: "international",
      targetRole: "third",
      lookAheadFrets: 3,
    });
    expect(extended.highFret).toBe(Math.min(15, base.highFret + 3));
    expect(extended.markers.some((marker) => marker.fret > base.highFret)).toBe(true);
    expect(extended.markers.every((marker) => marker.fret <= 15)).toBe(true);
  });

  it("keeps fretboard exercises orderable by level and shows at most two at a time", () => {
    const ordered = orderedFretboardExercises(
      fretboardExercisesFromCatalog(bundledExercises(), "fretboard_scale"),
    );
    expect(ordered.length).toBeGreaterThanOrEqual(30);
    expect(new Set(ordered.map((exercise) => exercise.level))).toEqual(
      new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
    );
    expect(new Set(ordered.map((exercise) => exercise.id)).size).toBe(ordered.length);
    expect(fretboardExercisePair(ordered, new Set()).map((exercise) => exercise.id)).toEqual([
      "fretboard-strings-up",
      "fretboard-open-string-names",
    ]);
    expect(
      fretboardExercisePair(ordered, new Set(["fretboard-strings-up"])).map(
        (exercise) => exercise.id,
      ),
    ).toEqual(["fretboard-open-string-names", "fretboard-low-string-roots"]);
    const stringsUp = FRETBOARD_EXERCISES.find((exercise) => exercise.id === "fretboard-strings-up")!;
    const stringsDown = FRETBOARD_EXERCISES.find(
      (exercise) => exercise.id === "fretboard-strings-down",
    )!;
    const resorted = orderedFretboardExercises([
      { ...stringsDown, level: 1 },
      { ...stringsUp, level: 2 },
    ]);
    expect(resorted.map((exercise) => exercise.id)).toEqual([
      "fretboard-strings-down",
      "fretboard-strings-up",
    ]);
    expect(stringWalkFrets(3, "up")).toEqual([0, 1, 2, 3]);
    expect(stringWalkFrets(3, "down")).toEqual([3, 2, 1, 0]);
    expect(practiceRoots(9, "minor")).toEqual([9, 5, 0, 7]);
    expect(
      exerciseSemitones(
        FRETBOARD_EXERCISES.find((exercise) => exercise.id === "fretboard-octave")!,
      ),
    ).toBe(12);
  });
});

describe("login return path and consistent dashboard keys", () => {
  it("keeps internal destinations and names the login target", () => {
    expect(sanitizeNextPath("/griffbrett")).toBe("/griffbrett");
    expect(sanitizeNextPath("//evil.example")).toBeUndefined();
    expect(sanitizeNextPath("/auth")).toBeUndefined();
    expect(afterAuthPath("/")).toBe("/dashboard");
    expect(afterAuthPath("/theorie")).toBe("/dashboard");
    expect(afterAuthPath("/admin")).toBe("/admin");
    expect(loginLeadForPath("/griffbrett")).toBe(
      "Melde dich an, um die Griffbrettübungen zu öffnen.",
    );
    expect(loginLeadForPath("/?bereich=skala")).toBe(loginLeadForPath("/griffbrett"));
    expect(loginLeadForPath("/?p=5")).toBe("Melde dich an, um weiter zu üben.");
    expect(loginLeadForPath("/profil")).toBe("Melde dich an, um das Dashboard zu öffnen.");
    expect(loginLeadForPath("/dashboard")).toBe("Melde dich an, um das Dashboard zu öffnen.");
  });

  it("pairs the last progression with a key of the same mode", () => {
    const templates = bundledTemplates();
    const major = resolveDashboardPractice({
      templates,
      sessions: [
        {
          id: "s1",
          created_at: "",
          duration_seconds: 30,
          guitar_type: "western",
          key: "E",
          template_id: "00000000-0000-4000-8000-000000000001",
          tempo_bpm: 90,
          title: "I – V – vi – IV",
          user_id: "u1",
        },
      ],
      favoriteKeyId: "Em",
    });
    expect(major.progression?.content.mode).toBe("major");
    expect(formatKey(major.key, "international")).toBe("E-Dur");
    expect(progressionChordLine(major.progression!.content, major.key, "international")).toBe(
      "E – B – C#m – A",
    );

    expect(areaProgress(["a", "c"], ["a", "b", "c"])).toEqual({
      completed: 2,
      total: 3,
      ratio: 2 / 3,
    });
    const minor = resolveDashboardPractice({
      templates,
      sessions: [],
      favoriteKeyId: "Em",
    });
    expect(minor.progression?.content.mode).toBe("minor");
    expect(formatKey(minor.key, "international")).toBe("E-Moll");
  });

  it("maps a panned or zoomed neck window back to the nearest Lage", () => {
    expect(viewForLage(null, 15)).toEqual({ start: 0, span: 16 });
    expect(viewForLage(5, 15)).toEqual({ start: 4, span: 6 });
    expect(lageFromView({ start: 0, span: 16 }, 15)).toBeNull();
    expect(lageFromView({ start: 5, span: 5 }, 15)).toBe(5);
    expect(lageFromView(panNeckView(viewForLage(5, 15), 15, 2), 15, false)).toBe(7);
    expect(zoomNeckView(viewForLage(5, 15), 15, 0.8).span).toBeLessThan(6);
  });

  it("marks the whole neck when the practice board can pan", () => {
    const piece = realizeProgression(SEED_PROGRESSIONS[5]!.content, parseKeyId("Am")!, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    const focus = chordFocus(piece, 0, {
      labels: "notes",
      naming: "international",
      targetRole: "third",
      fullNeck: true,
    });
    expect(focus.lowFret).toBe(0);
    expect(focus.highFret).toBe(15);
    expect(focus.markers.some((marker) => marker.fret > 7)).toBe(true);
  });

  it("stores a manually changed progression for later selection", () => {
    const owner = "test-owner";
    localStorage.removeItem(`gitarhub.savedProgressions.${owner}`);
    const content = contentWithQualities(SEED_PROGRESSIONS[0]!.content, ["m7"]);
    const saved = saveProgression(owner, {
      title: "Am7 Folge",
      content,
      keyId: "Am",
    });
    expect(readSavedProgressions(owner)[0]?.id).toBe(saved.id);
    expect(readSavedProgressions(owner)[0]?.content.chords[0]?.quality).toBe("m7");
    const renamed = updateProgression(owner, saved.id, { title: "Am7 neu" });
    expect(renamed.title).toBe("Am7 neu");
    expect(readSavedProgressions(owner)[0]?.title).toBe("Am7 neu");
    deleteProgression(owner, saved.id);
    expect(readSavedProgressions(owner)).toEqual([]);
  });

  it("keeps backing-loop defaults until the profile stores other values", () => {
    const owner = "loop-owner";
    localStorage.removeItem(`gitarhub.loopSettings.${owner}`);
    expect(readLoopSettings(owner)).toEqual(DEFAULT_LOOP_SETTINGS);
    writeLoopSettings(owner, { barsPerChord: 2, countInBars: 0, beat: true, chords: false });
    expect(readLoopSettings(owner)).toEqual({
      barsPerChord: 2,
      countInBars: 0,
      beat: true,
      chords: false,
    });
  });
});
