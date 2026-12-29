import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { bundledExercises } from "@/lib/bundled-exercises";
import { generateSeedSql } from "@/lib/seed-sql";
import { SEED_PROGRESSIONS } from "@/music/core/seed-templates";

describe("seed.sql", () => {
  it("matches the generated catalog of exercises and progressions", () => {
    const sql = readFileSync(resolve("seed.sql"), "utf8");
    expect(sql).toBe(generateSeedSql());
    for (const exercise of bundledExercises()) {
      expect(sql).toContain(exercise.slug);
      expect(sql).toContain(exercise.title);
    }
    for (const seed of SEED_PROGRESSIONS) {
      expect(sql).toContain(seed.id);
      expect(sql).toContain(seed.title);
    }
  });
});
