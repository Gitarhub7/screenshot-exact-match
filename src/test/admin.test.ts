import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isAdminProfile } from "@/lib/admin/access";
import {
  type ExerciseForm,
  duplicateExercise,
  emptyExerciseForm,
  emptyFilter,
  exerciseForm,
  exerciseIssues,
  filterList,
  mergeBundledExercises,
  progressionForm,
  progressionFromRow,
  rulesContent,
  slugify,
  uniqueSlug,
  validateExercise,
  validateProgression,
  withCategory,
} from "@/lib/admin/model";
import { formatFormula, parseFormula } from "@/lib/admin/progression-formula";
import { bundledExercises } from "@/lib/bundled-exercises";
import { bundledTemplates, mergeBundledProgressions } from "@/lib/bundled-templates";
import { customProgressionTitle } from "@/lib/progressions";
import { publicTemplates } from "@/lib/template-status";
import { SEED_PROGRESSIONS } from "@/music/core/seed-templates";
import { SCALES } from "@/music/core/theory";

const exercises = mergeBundledExercises([]);
const progressions = bundledTemplates()
  .filter((t) => t.type === "progression")
  .map(progressionFromRow);

const newExercise = (patch: Partial<ExerciseForm> = {}): ExerciseForm => ({
  ...emptyExerciseForm(exercises),
  slug: "neue-uebung",
  title: "Neue Übung",
  instruction: "Spiele mit.",
  steps: ["Erster Schritt"],
  ...patch,
});

describe("admin access", () => {
  it("only accepts profiles.is_admin = true", () => {
    expect(isAdminProfile({ is_admin: true })).toBe(true);
    expect(isAdminProfile({ is_admin: "true" })).toBe(false);
    expect(isAdminProfile({ id: "x" })).toBe(false);
    expect(isAdminProfile(null)).toBe(false);
  });
});

describe("progression formulas", () => {
  it("round-trips every seed progression", () => {
    for (const { content } of SEED_PROGRESSIONS) {
      const parsed = parseFormula(formatFormula(content.chords, content.mode), content.mode);
      expect(parsed).toEqual({ chords: content.chords, errors: [] });
    }
  });

  it("accepts extensions and reports invalid degrees", () => {
    expect(parseFormula("ii7 – V7 – Imaj7 – vii°", "major").errors).toEqual([]);
    expect(parseFormula("i, bVI, V7, #vii°7", "minor").errors).toEqual([]);
    expect(parseFormula("i, V, VII, IV, VI, III, iv, V", "minor").errors).toEqual([]);
    expect(parseFormula("I, II, X", "major").errors).toHaveLength(2);
    expect(parseFormula("I, V", "minor").errors).toHaveLength(1);
    expect(parseFormula("I", "major").errors).toEqual(["Mindestens 2 Akkorde angeben."]);
  });

  it("validates title and unique ids", () => {
    const form = progressionForm(progressions[0]!);
    expect(validateProgression(form, progressions)).toEqual({});
    const errors = validateProgression({ ...form, originalId: null, title: " " }, progressions);
    expect(Object.keys(errors).sort()).toEqual(["id", "title"]);
  });

  it("surfaces invalid stored content", () => {
    const row = bundledTemplates()[0]!;
    const item = progressionFromRow({
      ...row,
      content: { mode: "major", chords: [{ root: "1", quality: "maj" }, { root: "?" }] },
    });
    expect(item.issues[0]).toMatch(/Akkord 2/);
    expect(progressionFromRow({ ...row, content: [] }).issues.length).toBeGreaterThan(0);
  });

  it("hides unpublished templates and sorts by sort_order", () => {
    const [a, b, c] = bundledTemplates();
    expect(publicTemplates([a!, b!])).toEqual([a, b]);
    expect(
      publicTemplates([
        { ...a!, status: "published", sort_order: 2 },
        { ...b!, status: "draft", sort_order: 0 },
        { ...c!, status: "published", sort_order: 1 },
      ]).map((t) => t.id),
    ).toEqual([c!.id, a!.id]);
  });

  it("shows only custom titles", () => {
    for (const seed of SEED_PROGRESSIONS) {
      const custom = customProgressionTitle(seed.title, seed.content);
      if (seed.content.chords.length >= 5) expect(custom).toBe(seed.title);
      else expect(custom).toBeNull();
    }
    expect(customProgressionTitle("Pop", SEED_PROGRESSIONS[0]!.content)).toBe("Pop");
  });

  it("ships 15 major and 15 minor progressions sorted by difficulty", () => {
    expect(SEED_PROGRESSIONS).toHaveLength(30);
    const bundled = bundledTemplates().filter((template) => template.type === "progression");
    expect(bundled).toHaveLength(30);
    expect(bundled.every((template) => template.status === "published" && template.is_public)).toBe(
      true,
    );
    for (const mode of ["major", "minor"] as const) {
      const group = SEED_PROGRESSIONS.filter((seed) => seed.content.mode === mode).sort(
        (a, b) => a.sort_order - b.sort_order,
      );
      expect(group).toHaveLength(15);
      expect(group.map((seed) => seed.sort_order)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
      ]);
      expect(group.filter((seed) => seed.content.chords.length >= 5)).toHaveLength(5);
      expect(group.filter((seed) => seed.content.chords.length < 5)).toHaveLength(10);
      for (let index = 1; index < group.length; index++) {
        expect(group[index]!.difficulty).toBeGreaterThanOrEqual(group[index - 1]!.difficulty);
      }
      const listed = bundled
        .filter((template) => (template.content as { mode: string }).mode === mode)
        .map((template) => template.sort_order);
      expect(listed).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    }
    const text = SEED_PROGRESSIONS.map((seed) => `${seed.title} ${seed.description}`).join(" ");
    expect(text).not.toMatch(/canon|pachelbel|hotel|california|sucker|jonas/i);
  });

  it("fills missing bundled progressions and keeps admin rows editable", () => {
    const stored = bundledTemplates()
      .filter((template) => template.type === "progression")
      .slice(0, 8)
      .map((template) => ({ ...template, sort_order: 0 }));
    const merged = mergeBundledProgressions(stored);
    expect(merged.filter((template) => template.type === "progression")).toHaveLength(30);
    expect(merged.find((template) => template.id.endsWith("0001"))?.sort_order).toBe(2);
    for (const item of merged
      .filter((template) => template.type === "progression")
      .map(progressionFromRow)) {
      expect(item.issues).toEqual([]);
      expect(validateProgression(progressionForm(item), [])).toEqual({});
    }
  });

  it("seeds the same published progressions in seed.sql", () => {
    const sql = readFileSync(resolve("seed.sql"), "utf8");
    expect(sql).toMatch(/on conflict \(id\) do update set/);
    for (const seed of SEED_PROGRESSIONS) {
      expect(sql).toContain(seed.id);
      expect(sql).toContain(seed.title);
    }
    expect(sql).toMatch(/status = 'published'/);
  });
});

describe("exercise editing", () => {
  it("keeps all bundled exercises valid and unchanged on a round trip", () => {
    expect(exercises).toHaveLength(94);
    for (const item of exercises) {
      expect(exerciseIssues(item, exercises)).toEqual([]);
      const original = bundledExercises().find((e) => e.slug === item.slug)!;
      expect(rulesContent(exerciseForm(item))).toEqual(original.content);
    }
  });

  it("validates required fields, level, kind and slug", () => {
    expect(validateExercise(newExercise(), exercises)).toEqual({});
    const errors = validateExercise(
      newExercise({
        slug: exercises[0]!.slug,
        kind: "scale",
        instruction: "",
        steps: [],
        level: "11",
      }),
      exercises,
    );
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining(["slug", "kind", "instruction", "steps", "level"]),
    );
    const existing = exerciseForm(exercises[0]!);
    expect(validateExercise({ ...existing, slug: "anders" }, exercises)["slug"]).toBeDefined();
  });

  it("applies the free rule", () => {
    expect(
      validateExercise(newExercise({ isFree: true, level: "5" }), exercises)["isFree"],
    ).toBeDefined();
    const clash = newExercise({ isFree: true, level: "1" });
    expect(validateExercise(clash, exercises, "draft")).toEqual({});
    expect(validateExercise(clash, exercises, "published")["isFree"]).toBeDefined();
  });

  it("allows published chord_builder exercises", () => {
    const form = withCategory(newExercise(), "fretboard_chord");
    expect(form.kind).toBe("chord_builder");
    expect(validateExercise(form, exercises, "draft")).toEqual({});
    expect(validateExercise(form, exercises, "published")).toEqual({});
  });

  it("checks interval rules", () => {
    const item = exercises.find((e) => e.slug === "fretboard-fifth")!;
    const form = exerciseForm(item);
    expect(
      validateExercise({ ...form, rules: { ...form.rules, semitones: "5" } }, exercises)[
        "semitones"
      ],
    ).toBeDefined();
    expect(
      validateExercise({ ...form, rules: { ...form.rules, interval: "" } }, exercises)["interval"],
    ).toBeDefined();
  });

  it("duplicates as a draft with a new slug", () => {
    const copy = duplicateExercise(exercises[0]!, exercises);
    expect(copy.status).toBe("draft");
    expect(validateExercise(copy, exercises)).toEqual({});
    expect(slugify("Drei Töne, viel Luft")).toBe("drei-toene-viel-luft");
    expect(uniqueSlug("Neue Idee", exercises)).toBe("neue-idee");
    expect(uniqueSlug("neu", [{ slug: "neu" }, { slug: "neu-2" }])).toBe("neu-3");
  });

  it("filters and sorts", () => {
    const read = (item: (typeof exercises)[number]) => ({
      key: item.slug,
      category: item.category,
      mode: null,
    });
    const filter = { ...emptyFilter("level"), category: "progression", level: "1" };
    expect(filterList(exercises, filter, read).map((e) => e.title)).toEqual([
      "Grundton als Anker",
      "Ein Ton pro Takt",
      "Grundton und Quinte",
    ]);
  });

  it("renames only the display label of natural minor", () => {
    expect(SCALES.naturalMinor.label).toBe("Moll");
    expect(SCALES.harmonicMinor.label).toBe("Harmonisch Moll");
  });
});
