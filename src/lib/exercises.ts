import type { Parsed } from "@/lib/templates";
import type { ExerciseContent } from "@/music/core/content";

export const FREE_MAX_LEVEL = 4;
export const MAX_EXERCISE_LEVEL = 10;

export interface ExerciseGuide {
  id: string;
  level: number;
  instruction: string;
}

/**
 * Level map for the exercises that already exist in the seed templates.
 * Later rounds can add more ids per level without changing this shape.
 */
export const EXERCISE_GUIDES: ExerciseGuide[] = [
  {
    id: "00000000-0000-4000-8000-000000000202",
    level: 1,
    instruction:
      "Spiele auf jede Eins den Grundton des neuen Akkords. Die App zeigt die aktuelle Akkordfolge am Griffbrett und lässt den Grundton des nächsten Akkords pulsieren. Die Übung läuft richtig, wenn du den Wechsel hörst und genau diesen Grundton triffst.",
  },
  {
    id: "00000000-0000-4000-8000-000000000304",
    level: 1,
    instruction:
      "Spiele pro Takt genau einen Akkordton und halte ihn aus. Die App zeigt den aktuellen Akkord und seine Töne auf dem Griffbrett. Die Übung läuft richtig, wenn jeder Takt nur einen gehaltenen Ton hat und dieser Ton zum Akkord gehört.",
  },
  {
    id: "00000000-0000-4000-8000-000000000201",
    level: 2,
    instruction:
      "Triff bei jedem Akkordwechsel die Terz des neuen Akkords. Auf dem Griffbrett pulsiert jeweils die Terz des nächsten Akkords. Die Übung läuft richtig, wenn du auf die Eins des neuen Akkords genau diese Terz spielst.",
  },
  {
    id: "00000000-0000-4000-8000-000000000301",
    level: 3,
    instruction:
      "Wähle drei benachbarte Töne und spiele einen Takt, dann einen Takt Pause. Die App zeigt die Akkordfolge und den Begleitloop, damit du die Pausen hörst. Die Übung läuft richtig, wenn du nur diese drei Töne verwendest und die Pause wirklich stehen lässt.",
  },
  {
    id: "00000000-0000-4000-8000-000000000203",
    level: 4,
    instruction:
      "Beende jede Phrase auf der Quinte des neuen Akkords. Die App lässt die Quinte des nächsten Akkords auf dem Griffbrett pulsieren. Die Übung läuft richtig, wenn das Phrasenende auf dieser Quinte landet und nicht zufällig auf einem anderen Ton.",
  },
  {
    id: "00000000-0000-4000-8000-000000000302",
    level: 5,
    instruction:
      "Spiele zwei Takte Frage und zwei Takte Antwort über dieselbe Akkordfolge. Die App zeigt aktuellen und nächsten Akkord, damit die Antwort auf einem Akkordton landen kann. Die Übung läuft richtig, wenn die Frage offen bleibt und die Antwort denselben Rhythmus mit einem Akkordton schließt.",
  },
  {
    id: "00000000-0000-4000-8000-000000000303",
    level: 6,
    instruction:
      "Behalte ein rhythmisches Motiv und passe nur die Töne an jeden Akkord an. Die App zeigt den aktuellen Akkord und seine Akkordtöne auf dem Griffbrett. Die Übung läuft richtig, wenn der Rhythmus gleich bleibt und die Töne mit dem Akkord wechseln.",
  },
  {
    id: "00000000-0000-4000-8000-000000000204",
    level: 7,
    instruction:
      "Lande auf der Septime, wo der Akkord eine hat, sonst auf der Terz. Die App pulsiert den passenden Zielton des nächsten Akkords. Die Übung läuft richtig, wenn du den markierten Ton kurz vor dem Wechsel triffst und ihn danach einen Schritt auflöst.",
  },
];

const GUIDE_BY_ID = new Map(EXERCISE_GUIDES.map((guide) => [guide.id, guide]));

export function exerciseLevel(id: string, fallback = 1): number {
  return GUIDE_BY_ID.get(id)?.level ?? fallback;
}

export function exerciseInstruction(id: string, fallback: string): string {
  return GUIDE_BY_ID.get(id)?.instruction ?? fallback;
}

export interface RankedExercise extends Parsed<ExerciseContent> {
  level: number;
  instruction: string;
  kind: "target" | "phrasing";
}

export function rankExercises(
  targets: Parsed<ExerciseContent>[],
  phrasings: Parsed<ExerciseContent>[],
): RankedExercise[] {
  const ranked: RankedExercise[] = [
    ...targets.map((entry) => ({
      ...entry,
      kind: "target" as const,
      level: exerciseLevel(entry.template.id, entry.template.difficulty),
      instruction: exerciseInstruction(entry.template.id, entry.template.description),
    })),
    ...phrasings.map((entry) => ({
      ...entry,
      kind: "phrasing" as const,
      level: exerciseLevel(entry.template.id, entry.template.difficulty),
      instruction: exerciseInstruction(entry.template.id, entry.template.description),
    })),
  ];
  return ranked.sort((a, b) => a.level - b.level || a.template.id.localeCompare(b.template.id));
}

export function exercisesByLevel(exercises: RankedExercise[]): RankedExercise[][] {
  const buckets: RankedExercise[][] = Array.from({ length: MAX_EXERCISE_LEVEL }, () => []);
  for (const exercise of exercises) {
    const index = Math.min(MAX_EXERCISE_LEVEL, Math.max(1, exercise.level)) - 1;
    buckets[index]?.push(exercise);
  }
  return buckets;
}

export function isFreeExercise(exercise: RankedExercise, ordered: RankedExercise[]): boolean {
  if (exercise.level > FREE_MAX_LEVEL) return false;
  const firstAtLevel = ordered.find((entry) => entry.level === exercise.level);
  return firstAtLevel?.template.id === exercise.template.id;
}

export function nextOpenExercise(
  ordered: RankedExercise[],
  completed: ReadonlySet<string>,
  signedIn: boolean,
): RankedExercise | undefined {
  return ordered.find((exercise) => {
    if (completed.has(exercise.template.id)) return false;
    return signedIn || isFreeExercise(exercise, ordered);
  });
}

/** Guests only ever see the four free exercises, one per level 1–4. */
export function guestExercisePool(ordered: RankedExercise[]): RankedExercise[] {
  return ordered.filter((exercise) => isFreeExercise(exercise, ordered));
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
  const open = pool.filter((exercise) => !completed.has(exercise.template.id));
  const done = pool.filter((exercise) => completed.has(exercise.template.id));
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

export function levelRingColor(level: number): string {
  const colors = [
    "oklch(0.84 0.14 145)",
    "oklch(0.80 0.15 130)",
    "oklch(0.84 0.16 105)",
    "oklch(0.80 0.16 85)",
    "oklch(0.74 0.16 60)",
    "oklch(0.68 0.16 48)",
    "oklch(0.56 0.12 42)",
    "oklch(0.48 0.12 36)",
    "oklch(0.42 0.14 30)",
    "oklch(0.38 0.16 25)",
  ];
  return colors[Math.min(10, Math.max(1, level)) - 1] ?? colors[0]!;
}
