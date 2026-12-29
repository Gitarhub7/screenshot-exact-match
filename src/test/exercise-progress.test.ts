import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const remote = vi.hoisted(() => ({
  rows: [] as { kind: string; exercise_id: string; user_id: string }[],
  missing: false,
  writeFails: false,
  inserts: [] as { kind: string; exercise_id: string; user_id?: string }[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table !== "exercise_completions") throw new Error(`unexpected table ${table}`);
      return {
        select: () => ({
          eq: async (_column: string, kind: string) => {
            if (remote.missing) {
              return {
                data: null,
                error: { code: "PGRST205", message: "Could not find the table" },
              };
            }
            return {
              data: remote.rows.filter((row) => row.kind === kind),
              error: null,
            };
          },
        }),
        insert: async (rows: { kind: string; exercise_id: string; user_id?: string }[]) => {
          if (remote.missing) {
            return { error: { code: "PGRST205", message: "Could not find the table" } };
          }
          if (remote.writeFails) {
            return { error: { code: "42501", message: "new row violates row-level security policy" } };
          }
          remote.inserts.push(...rows);
          for (const row of rows) {
            if (
              !remote.rows.some(
                (entry) =>
                  entry.kind === row.kind &&
                  entry.exercise_id === row.exercise_id &&
                  entry.user_id === (row.user_id ?? "user-1"),
              )
            ) {
              remote.rows.push({
                kind: row.kind,
                exercise_id: row.exercise_id,
                user_id: row.user_id ?? "user-1",
              });
            }
          }
          return { error: null };
        },
      };
    },
  },
}));

import {
  loadCompletedExercises,
  persistCompletedExercises,
  readCompletedExercises,
  writeCompletedExercises,
} from "@/lib/exercises";
import {
  loadCompletedFretboardExercises,
  persistCompletedFretboardExercises,
  readCompletedFretboardExercises,
  writeCompletedFretboardExercises,
  exerciseHidesNoteLabels,
  FRETBOARD_EXERCISES,
} from "@/lib/fretboard-exercises";
import { mergeCompletedIds } from "@/lib/exercise-completions";

describe("exercise progress", () => {
  beforeEach(() => {
    localStorage.clear();
    remote.rows = [];
    remote.missing = false;
    remote.writeFails = false;
    remote.inserts = [];
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("merges completed ids without duplicates", () => {
    expect(mergeCompletedIds(["a", "b"], ["b", "c"], ["a"])).toEqual(["a", "b", "c"]);
  });

  it("keeps guest completions locally and does not store partial runs", async () => {
    writeCompletedExercises(null, ["done-1"]);
    expect(await loadCompletedExercises(null)).toEqual(["done-1"]);
    await persistCompletedExercises(null, ["done-1", "done-1"]);
    expect(readCompletedExercises(null)).toEqual(["done-1"]);
    expect(remote.inserts).toEqual([]);
  });

  it("uploads guest completions after login and merges them with the database", async () => {
    writeCompletedExercises(null, ["guest-1", "shared"]);
    writeCompletedExercises("user-1", ["local-1"]);
    remote.rows = [{ kind: "practice", exercise_id: "shared", user_id: "user-1" }];

    const loaded = await loadCompletedExercises("user-1");
    expect(loaded.sort()).toEqual(["guest-1", "local-1", "shared"]);
    expect(readCompletedExercises("user-1").sort()).toEqual(["guest-1", "local-1", "shared"]);
    expect(readCompletedExercises(null)).toEqual([]);
    expect(remote.inserts.map((row) => row.exercise_id).sort()).toEqual(["guest-1", "local-1"]);
  });

  it("keeps remote completions when uploading missing rows fails", async () => {
    remote.writeFails = true;
    writeCompletedExercises(null, ["guest-1"]);
    remote.rows = [{ kind: "practice", exercise_id: "remote-1", user_id: "user-1" }];
    expect((await loadCompletedExercises("user-1")).sort()).toEqual(["guest-1", "remote-1"]);
    expect(readCompletedExercises("user-1").sort()).toEqual(["guest-1", "remote-1"]);
  });

  it("falls back to local progress when the completions table is missing", async () => {
    remote.missing = true;
    writeCompletedExercises("user-1", ["kept"]);
    writeCompletedFretboardExercises("guest", ["fret-guest"]);
    expect(await loadCompletedExercises("user-1")).toEqual(["kept"]);
    expect(await loadCompletedFretboardExercises("user-1")).toEqual(["fret-guest"]);
    expect(readCompletedFretboardExercises("user-1")).toEqual(["fret-guest"]);
  });

  it("stores only finished fretboard exercises", async () => {
    await persistCompletedFretboardExercises("user-1", ["fretboard-strings-up"]);
    expect(readCompletedFretboardExercises("user-1")).toEqual(["fretboard-strings-up"]);
    expect(remote.rows).toEqual([
      { kind: "fretboard", exercise_id: "fretboard-strings-up", user_id: "user-1" },
    ]);
  });

  it("hides labels only for exercises that ask for it", () => {
    const random = FRETBOARD_EXERCISES.find((exercise) => exercise.id === "fretboard-random-notes");
    const scale = FRETBOARD_EXERCISES.find(
      (exercise) => exercise.id === "fretboard-minor-pentatonic",
    );
    expect(exerciseHidesNoteLabels(null)).toBe(false);
    expect(exerciseHidesNoteLabels(random ?? null)).toBe(true);
    expect(exerciseHidesNoteLabels(scale ?? null)).toBe(false);
  });
});
