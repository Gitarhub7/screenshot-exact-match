import { describe, expect, it } from "vitest";
import { bundledExercises } from "@/lib/bundled-exercises";
import {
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

function exercise(partial: Partial<ExerciseRecord> & Pick<ExerciseRecord, "slug" | "category">): ExerciseRecord {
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
  it("filters published exercises by category", () => {
    const catalog = bundledExercises();
    expect(exercisesForCategory(catalog, "progression")).toHaveLength(8);
    expect(exercisesForCategory(catalog, "fretboard_scale")).toHaveLength(10);
    expect(exercisesForCategory(catalog, "fretboard_chord")).toHaveLength(0);
    expect(exercisesForCategory(catalog, "ear")).toHaveLength(0);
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
    expect(rankProgressionExercises(bundledExercises()).map((entry) => entry.title)).toEqual([
      "Grundton als Anker",
      "Ein Ton pro Takt",
      "Lande auf der Terz",
      "Drei Töne, viel Luft",
      "Quinte als offene Frage",
      "Frage und Antwort",
      "Ein Rhythmus, neue Töne",
      "Septime als Farbe",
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

  it("keeps fretboard_chord empty until a published exercise exists", () => {
    expect(fretboardExercisesFromCatalog(bundledExercises(), "fretboard_chord")).toEqual([]);
    expect(
      orderedFretboardExercises(
        fretboardExercisesFromCatalog(bundledExercises(), "fretboard_scale"),
      ).map((entry) => entry.id),
    ).toEqual([
      "fretboard-strings-up",
      "fretboard-strings-down",
      "fretboard-minor-pentatonic",
      "fretboard-random-notes",
      "fretboard-minor-third",
      "fretboard-fifth",
      "fretboard-octave",
      "fretboard-major-third",
      "fretboard-major-scale",
      "fretboard-minor-seventh",
    ]);
  });

  it("falls back to the bundled catalog when loading fails or returns nothing", () => {
    const bundled = publishedExercises(bundledExercises());
    expect(resolvePublishedExercises(null, true)).toEqual(bundled);
    expect(resolvePublishedExercises([], false)).toEqual(bundled);
    expect(
      resolvePublishedExercises(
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
      ).map((entry) => entry.slug),
    ).toEqual(["remote-progression"]);
  });
});
