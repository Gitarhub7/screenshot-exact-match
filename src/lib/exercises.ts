import { levelColors } from "@/design/tokens";
import { loadCompletions, persistCompletions } from "@/lib/exercise-completions";
import {
  rankProgressionExercises,
  type ExerciseRecord,
  type RankedExercise,
} from "@/lib/exercise-catalog";

export const MAX_EXERCISE_LEVEL = 10;

export type { RankedExercise };

export function rankExercises(rows: readonly ExerciseRecord[]): RankedExercise[] {
  return rankProgressionExercises(rows);
}

export function exercisesByLevel(exercises: RankedExercise[]): RankedExercise[][] {
  const buckets: RankedExercise[][] = Array.from({ length: MAX_EXERCISE_LEVEL }, () => []);
  for (const exercise of exercises) {
    const index = Math.min(MAX_EXERCISE_LEVEL, Math.max(1, exercise.level)) - 1;
    buckets[index]?.push(exercise);
  }
  return buckets;
}

export function isFreeExercise(exercise: RankedExercise): boolean {
  return exercise.is_free;
}

export function nextOpenExercise(
  ordered: RankedExercise[],
  completed: ReadonlySet<string>,
  signedIn: boolean,
): RankedExercise | undefined {
  return ordered.find((exercise) => {
    if (completed.has(exercise.id)) return false;
    return signedIn || isFreeExercise(exercise);
  });
}

/** Guests only see exercises marked free in the catalog. */
export function guestExercisePool(ordered: RankedExercise[]): RankedExercise[] {
  return ordered.filter((exercise) => isFreeExercise(exercise));
}

export function practiceExercisePool(
  ordered: RankedExercise[],
  signedIn: boolean,
): RankedExercise[] {
  return signedIn ? ordered : guestExercisePool(ordered);
}

/**
 * The practice page shows at most two exercises. Completing one replaces it
 * with the next open exercise from the same pool.
 */
export function practiceExercisePair(
  pool: RankedExercise[],
  completed: ReadonlySet<string>,
): RankedExercise[] {
  const open = pool.filter((exercise) => !completed.has(exercise.id));
  const done = pool.filter((exercise) => completed.has(exercise.id));
  if (open.length >= 2) return open.slice(0, 2);
  if (open.length === 1) return [...open, ...done.slice(-1)].slice(0, 2);
  return done.slice(-2);
}

const PROGRESS_KEY = "gitarhub.completedExercises";

function progressStorageKey(userId: string | null): string {
  return userId ? `${PROGRESS_KEY}.${userId}` : `${PROGRESS_KEY}.guest`;
}

export function readCompletedExercises(userId: string | null): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(progressStorageKey(userId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((entry) => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

export function writeCompletedExercises(userId: string | null, ids: string[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(progressStorageKey(userId), JSON.stringify([...new Set(ids)]));
}

export function loadCompletedExercises(userId: string | null): Promise<string[]> {
  return loadCompletions(userId, "practice", () => readCompletedExercises(userId), {
    readGuest: () => readCompletedExercises(null),
    writeLocal: (ids) => writeCompletedExercises(userId, ids),
    clearGuest: () => writeCompletedExercises(null, []),
  });
}

export function persistCompletedExercises(userId: string | null, ids: string[]): Promise<void> {
  return persistCompletions(userId, "practice", ids, (next) =>
    writeCompletedExercises(userId, next),
  );
}

export function levelRingColor(level: number): string {
  return levelColors[Math.min(10, Math.max(1, level)) - 1] ?? levelColors[0]!;
}
