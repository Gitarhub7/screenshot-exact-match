import { describe, expect, it } from "vitest";
import { bundledExercises } from "@/lib/bundled-exercises";
import {
  EXERCISE_CATEGORIES,
  EXERCISE_KINDS,
  exercisesForCategory,
  fretboardExercisesFromCatalog,
  publishedExercises,
  rankProgressionExercises,
  resolvePublishedExercises,
  sortExercises,
  type ExerciseRecord,
} from "@/lib/exercise-catalog";
import { isFreeExercise, rankExercises } from "@/lib/exercises";
import { orderedFretboardExercises } from "@/lib/fretboard-exercises";
import { SPECIAL_CHORD_QUALITY_IDS, SPECIAL_SCALE_IDS } from "@/music/core/theory";

function exercise(
  partial: Partial<ExerciseRecord> & Pick<ExerciseRecord, "slug" | "category">,
): ExerciseRecord {
  return {
    id: partial.slug,
    slug: partial.slug,
    category: partial.category,
    kind: partial.kind ?? "phrasing",
    title: partial.title ?? partial.slug,
    description: partial.description ?? "",
    instruction: partial.instruction ?? "",
    steps: partial.steps ?? ["Schritt"],
    level: partial.level ?? 1,
    sort_order: partial.sort_order ?? 1,
    is_free: partial.is_free ?? false,
    status: partial.status ?? "published",
    content: partial.content ?? {},
  };
}

describe("exercise catalog", () => {
  it("keeps three categories with at least 30 published exercises from level 1 to 10", () => {
    const catalog = bundledExercises();
    expect(EXERCISE_CATEGORIES).toEqual(["progression", "fretboard_scale", "fretboard_chord"]);
    for (const category of EXERCISE_CATEGORIES) {
      const entries = exercisesForCategory(catalog, category);
      expect(entries.length).toBeGreaterThanOrEqual(30);
      expect(new Set(entries.map((entry) => entry.level))).toEqual(
        new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
      );
      expect(
        entries.every((entry, index) => index === 0 || entry.level >= entries[index - 1]!.level),
      ).toBe(true);
      for (let level = 1; level <= 10; level++) {
        const count = entries.filter((entry) => entry.level === level).length;
        expect(count).toBeGreaterThanOrEqual(2);
        expect(count).toBeLessThanOrEqual(4);
      }
    }
    expect(exercisesForCategory(catalog, "progression").length).toBeGreaterThanOrEqual(30);
    expect(exercisesForCategory(catalog, "fretboard_scale").length).toBeGreaterThanOrEqual(30);
    expect(exercisesForCategory(catalog, "fretboard_chord").length).toBeGreaterThanOrEqual(30);
  });

  it("allows more than 30 published exercises in one category", () => {
    const extra = exercise({
      slug: "progression-extra-31",
      category: "progression",
      kind: "phrasing",
      status: "published",
      level: 6,
      sort_order: 9,
    });
    expect(exercisesForCategory([...bundledExercises(), extra], "progression").length).toBeGreaterThan(
      30,
    );
  });

  it("puts concepts before patterns and keeps free improvisation on level 10", () => {
    const catalog = bundledExercises();
    const progression = exercisesForCategory(catalog, "progression");
    const scale = exercisesForCategory(catalog, "fretboard_scale");
    const chords = exercisesForCategory(catalog, "fretboard_chord");
    const levelOf = (entries: typeof progression, slug: string) =>
      entries.find((entry) => entry.slug === slug)?.level ?? 0;

    expect(
      progression.filter((entry) => entry.kind === "lick").every((entry) => entry.level >= 4),
    ).toBe(true);
    expect(levelOf(progression, "progression-arpeggio-triads")).toBeLessThan(
      levelOf(progression, "progression-arpeggio-eighths"),
    );
    expect(levelOf(progression, "00000000-0000-4000-8000-000000000204")).toBeLessThanOrEqual(4);

    expect(levelOf(scale, "fretboard-octave")).toBeLessThan(
      levelOf(scale, "fretboard-build-scales-from-intervals"),
    );
    expect(levelOf(scale, "fretboard-minor-third")).toBeLessThan(
      levelOf(scale, "fretboard-build-scales-from-intervals"),
    );
    expect(levelOf(scale, "fretboard-fifth")).toBeLessThan(
      levelOf(scale, "fretboard-build-scales-from-intervals"),
    );
    expect(levelOf(scale, "fretboard-build-scales-from-intervals")).toBeLessThan(
      levelOf(scale, "fretboard-minor-pentatonic"),
    );
    expect(levelOf(scale, "fretboard-major-box")).toBeLessThanOrEqual(5);
    expect(levelOf(scale, "fretboard-lick-pentatonic")).toBeGreaterThan(
      levelOf(scale, "fretboard-minor-pentatonic"),
    );
    expect(scale.some((entry) => entry.slug === "fretboard-three-notes-per-string")).toBe(true);
    expect(scale.some((entry) => entry.slug === "fretboard-major-scale")).toBe(false);
    expect(catalog.find((entry) => entry.slug === "fretboard-major-scale")?.status).toBe(
      "archived",
    );

    expect(levelOf(chords, "chord-build-triad-intervals")).toBeLessThan(
      levelOf(chords, "chord-f-major-barre"),
    );
    expect(levelOf(chords, "chord-build-seventh-intervals")).toBeLessThanOrEqual(
      levelOf(chords, "chord-g7-rhythm"),
    );

    for (const category of EXERCISE_CATEGORIES) {
      const freeImprov = exercisesForCategory(catalog, category).filter(
        (entry) => entry.kind === "free_improvisation",
      );
      expect(freeImprov.every((entry) => entry.level === 10)).toBe(true);
    }
  });

  it("includes the new practice kinds and no church-mode or melodic-minor exercises", () => {
    const catalog = bundledExercises();
    const kinds = new Set(catalog.map((entry) => entry.kind));
    for (const kind of [
      "lick",
      "arpeggio",
      "solo",
      "free_improvisation",
      "rhythm",
      "call_response",
      "chord_tones",
      "transpose",
    ] as const) {
      expect(EXERCISE_KINDS).toContain(kind);
      expect(kinds.has(kind)).toBe(true);
    }
    expect(
      catalog.some(
        (entry) =>
          (entry.content.scale !== undefined &&
            (SPECIAL_SCALE_IDS as readonly string[]).includes(entry.content.scale)) ||
          (entry.content.chordQuality !== undefined &&
            (SPECIAL_CHORD_QUALITY_IDS as readonly string[]).includes(entry.content.chordQuality)),
      ),
    ).toBe(false);
  });

  it("filters published exercises by category", () => {
    expect(
      publishedExercises([
        exercise({ slug: "draft-one", category: "progression", status: "draft" }),
        exercise({ slug: "live-one", category: "progression", status: "published" }),
        exercise({ slug: "old-one", category: "progression", status: "archived" }),
      ]).map((entry) => entry.slug),
    ).toEqual(["live-one"]);
  });

  it("sorts by level, then sort_order, then slug", () => {
    const sorted = sortExercises([
      exercise({ slug: "b", category: "progression", level: 2, sort_order: 1 }),
      exercise({ slug: "c", category: "progression", level: 1, sort_order: 2 }),
      exercise({ slug: "a", category: "progression", level: 1, sort_order: 1 }),
      exercise({ slug: "d", category: "progression", level: 1, sort_order: 1 }),
    ]);
    expect(sorted.map((entry) => entry.slug)).toEqual(["a", "d", "c", "b"]);
    expect(
      rankProgressionExercises(bundledExercises())
        .map((entry) => entry.title)
        .slice(0, 4),
    ).toEqual([
      "Grundton als Anker",
      "Ein Ton pro Takt",
      "Grundton und Quinte",
      "Lande auf der Terz",
    ]);
  });

  it("reads the free rule from exercise data", () => {
    const ranked = rankExercises([
      exercise({
        slug: "paid-low",
        category: "progression",
        kind: "target_note",
        level: 1,
        sort_order: 1,
        is_free: false,
        title: "Nicht frei",
      }),
      exercise({
        slug: "free-high",
        category: "progression",
        kind: "phrasing",
        level: 8,
        sort_order: 1,
        is_free: true,
        title: "Frei",
      }),
    ]);
    expect(ranked.filter((entry) => isFreeExercise(entry)).map((entry) => entry.slug)).toEqual([
      "free-high",
    ]);
    expect(isFreeExercise(rankExercises(bundledExercises())[0]!)).toBe(true);
  });

  it("loads scale and chord exercises from the bundled catalog", () => {
    expect(
      fretboardExercisesFromCatalog(bundledExercises(), "fretboard_chord").length,
    ).toBeGreaterThanOrEqual(30);
    expect(
      fretboardExercisesFromCatalog(bundledExercises(), "fretboard_scale").some(
        (entry) => entry.id === "fretboard-build-scales-from-intervals",
      ),
    ).toBe(true);
    expect(
      orderedFretboardExercises(
        fretboardExercisesFromCatalog(bundledExercises(), "fretboard_scale"),
      )
        .map((entry) => entry.id)
        .slice(0, 3),
    ).toEqual([
      "fretboard-strings-up",
      "fretboard-open-string-names",
      "fretboard-low-string-roots",
    ]);
  });

  it("falls back to the bundled catalog when loading fails or returns nothing", () => {
    const bundled = publishedExercises(bundledExercises());
    expect(resolvePublishedExercises(null, true)).toEqual(bundled);
    expect(resolvePublishedExercises([], false)).toEqual(bundled);
    const remoteOnly = resolvePublishedExercises(
      [
        {
          id: "remote",
          slug: "remote-progression",
          category: "progression",
          kind: "phrasing",
          title: "Remote",
          description: "",
          instruction: "Remote",
          steps: ["Schritt"],
          level: 1,
          sort_order: 1,
          is_free: true,
          status: "published",
          content: {},
          created_at: "",
          updated_at: "",
        },
      ],
      false,
    );
    expect(remoteOnly.some((entry) => entry.slug === "remote-progression")).toBe(true);
    expect(remoteOnly).toHaveLength(bundled.length + 1);
    expect(
      resolvePublishedExercises(
        [
          {
            id: "archived",
            slug: "fretboard-strings-up",
            category: "fretboard_scale",
            kind: "strings",
            title: "Archiv",
            description: "",
            instruction: "Archiv",
            steps: ["Schritt"],
            level: 1,
            sort_order: 1,
            is_free: true,
            status: "archived",
            content: {},
            created_at: "",
            updated_at: "",
          },
          {
            id: "live",
            slug: "remote-progression",
            category: "progression",
            kind: "phrasing",
            title: "Remote",
            description: "",
            instruction: "Remote",
            steps: ["Schritt"],
            level: 1,
            sort_order: 1,
            is_free: true,
            status: "published",
            content: {},
            created_at: "",
            updated_at: "",
          },
        ],
        false,
      ).some((entry) => entry.slug === "fretboard-strings-up"),
    ).toBe(false);
  });

  it("shows an archived bundled exercise again after it is published", () => {
    const restored = resolvePublishedExercises(
      [
        {
          id: "restored",
          slug: "fretboard-major-scale",
          category: "fretboard_scale",
          kind: "scale",
          title: "Dur-Tonleiter in einer Lage",
          description: "",
          instruction: "Spiele die Dur-Tonleiter.",
          steps: ["Grundton finden"],
          level: 9,
          sort_order: 9,
          is_free: false,
          status: "published",
          content: { mode: "major", scale: "major", position: 0, defaultRootPc: 0 },
          created_at: "",
          updated_at: "",
        },
        {
          id: "live",
          slug: "remote-progression",
          category: "progression",
          kind: "phrasing",
          title: "Remote",
          description: "",
          instruction: "Remote",
          steps: ["Schritt"],
          level: 1,
          sort_order: 1,
          is_free: true,
          status: "published",
          content: {},
          created_at: "",
          updated_at: "",
        },
      ],
      false,
    );
    expect(restored.some((entry) => entry.slug === "fretboard-major-scale")).toBe(true);
    expect(restored.length).toBeGreaterThan(publishedExercises(bundledExercises()).length);
  });
});
