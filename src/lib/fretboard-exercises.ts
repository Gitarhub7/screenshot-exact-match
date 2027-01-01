import { bundledExercises } from "@/lib/bundled-exercises";
import { fretboardExercisesFromCatalog } from "@/lib/exercise-catalog";
import { loadCompletions, persistCompletions } from "@/lib/exercise-completions";
import {
  interval,
  mod,
  type ChordQuality,
  type IntervalName,
  type Mode,
  type ScaleId,
} from "@/music/core/theory";
import { STRING_COUNT } from "@/music/guitar/fretboard";

export interface FretboardExercise {
  id: string;
  level: number;
  sort_order?: number;
  title: string;
  instruction: string;
  steps: string[];
  kind:
    | "strings"
    | "scale"
    | "random"
    | "intervals"
    | "chord_builder"
    | "lick"
    | "arpeggio"
    | "free_improvisation"
    | "call_response"
    | "transpose"
    | "rhythm";
  is_free?: boolean;
  direction?: "up" | "down";
  mode?: Mode;
  scale?: ScaleId;
  position?: number | null;
  defaultRootPc?: number;
  interval?: IntervalName;
  /** Used when the target is an octave, which has no separate interval chip. */
  semitones?: number;
  intervalLabel?: string;
  hideLabels?: boolean;
  hint?: string;
  chordQuality?: ChordQuality;
  bars?: number;
  minBars?: number;
  metronome?: boolean;
  pattern?: string;
  templateId?: string;
}

/** Scale and chord exercises come from the bundled catalog. */
export const FRETBOARD_EXERCISES: FretboardExercise[] = [
  ...fretboardExercisesFromCatalog(bundledExercises(), "fretboard_scale"),
  ...fretboardExercisesFromCatalog(bundledExercises(), "fretboard_chord"),
];

const PROGRESS_KEY = "gitarhub.completedFretboardExercises";

export function orderedFretboardExercises(
  catalog: readonly FretboardExercise[] = FRETBOARD_EXERCISES,
): FretboardExercise[] {
  return catalog
    .map((exercise, index) => ({ exercise, index }))
    .sort(
      (a, b) =>
        a.exercise.level - b.exercise.level ||
        (a.exercise.sort_order ?? a.index) - (b.exercise.sort_order ?? b.index) ||
        a.index - b.index,
    )
    .map((entry) => entry.exercise);
}

export function fretboardExercisePair(
  pool: readonly FretboardExercise[],
  completed: ReadonlySet<string>,
): FretboardExercise[] {
  const open = pool.filter((exercise) => !completed.has(exercise.id));
  const done = pool.filter((exercise) => completed.has(exercise.id));
  if (open.length >= 2) return open.slice(0, 2);
  if (open.length === 1) return [...open, ...done.slice(-1)].slice(0, 2);
  return done.slice(-2);
}

export function nextFretboardExercise(
  pool: readonly FretboardExercise[],
  completed: ReadonlySet<string>,
): FretboardExercise | undefined {
  return pool.find((exercise) => !completed.has(exercise.id));
}

function progressStorageKey(userId: string): string {
  return `${PROGRESS_KEY}.${userId}`;
}

export function readCompletedFretboardExercises(userId: string): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(progressStorageKey(userId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((entry) => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

export function writeCompletedFretboardExercises(userId: string, ids: string[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(progressStorageKey(userId), JSON.stringify([...new Set(ids)]));
}

export function loadCompletedFretboardExercises(userId: string | null): Promise<string[]> {
  const owner = userId ?? "guest";
  return loadCompletions(userId, "fretboard", () => readCompletedFretboardExercises(owner), {
    readGuest: () => readCompletedFretboardExercises("guest"),
    writeLocal: (ids) => writeCompletedFretboardExercises(owner, ids),
    clearGuest: () => writeCompletedFretboardExercises("guest", []),
  });
}

export function persistCompletedFretboardExercises(
  userId: string | null,
  ids: string[],
): Promise<void> {
  const owner = userId ?? "guest";
  return persistCompletions(userId, "fretboard", ids, (next) =>
    writeCompletedFretboardExercises(owner, next),
  );
}

/** Note names stay visible unless the running exercise asks to hide them. */
export function exerciseHidesNoteLabels(exercise: FretboardExercise | null): boolean {
  return Boolean(exercise?.hideLabels);
}

export function stringWalkFrets(maxFret: number, direction: "up" | "down"): number[] {
  const frets = Array.from({ length: maxFret + 1 }, (_, fret) => fret);
  return direction === "up" ? frets : frets.reverse();
}

export function nextStringIndex(stringIndex: number): number | null {
  return stringIndex + 1 < STRING_COUNT ? stringIndex + 1 : null;
}

export function practiceRoots(rootPc: number, mode: Mode): number[] {
  const steps = mode === "minor" ? [0, 8, 3, 10] : [0, 7, 9, 5];
  return steps.map((step) => mod(rootPc + step, 12));
}

export function exerciseSemitones(exercise: FretboardExercise): number {
  if (exercise.semitones !== undefined) return exercise.semitones;
  return exercise.interval ? interval(exercise.interval).semitones : 0;
}

export function exerciseIntervalLabel(exercise: FretboardExercise): string {
  return exercise.intervalLabel ?? exercise.interval ?? "";
}

export function nextRandomPc(previous: number | null, random: () => number = Math.random): number {
  const pc = Math.floor(random() * 12) % 12;
  if (previous === null || pc !== previous) return pc;
  return (pc + 1) % 12;
}
