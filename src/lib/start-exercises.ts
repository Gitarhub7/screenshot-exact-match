import type { RankedExercise } from "@/lib/exercise-catalog";

/** Guest homepage trials, in the order the visitor plays them. */
export const START_TRIALS = [
  {
    slug: "00000000-0000-4000-8000-000000000202",
    label: "Grundton",
    short: "Triff den Grundton.",
    overlay: ["Triff den Grundton.", "Wechsle die Oktave.", "Vom Halbton darunter."],
  },
  {
    slug: "00000000-0000-4000-8000-000000000201",
    label: "Terz",
    short: "Lande auf der Terz.",
    overlay: ["Höre zuerst nur zu.", "Spiele die Terz.", "Verbinde die Terzen."],
  },
  {
    slug: "00000000-0000-4000-8000-000000000301",
    label: "Drei Töne",
    short: "Drei Töne, dann Pause.",
    overlay: ["Drei Töne wählen.", "Takt spielen, Takt Pause.", "Nur den Rhythmus ändern."],
  },
] as const;

export const START_TRIAL_COUNT = START_TRIALS.length;

export function startTrialExercises(exercises: readonly RankedExercise[]): RankedExercise[] {
  return START_TRIALS.flatMap((trial) => {
    const match = exercises.find(
      (exercise) => exercise.slug === trial.slug || exercise.id === trial.slug,
    );
    return match ? [match] : [];
  });
}

export function startTrialLabel(exercise: RankedExercise): string {
  return (
    START_TRIALS.find((trial) => trial.slug === exercise.slug || trial.slug === exercise.id)
      ?.label ?? exercise.title
  );
}

export function startTrialShort(exercise: RankedExercise): string {
  return (
    START_TRIALS.find((trial) => trial.slug === exercise.slug || trial.slug === exercise.id)
      ?.short ?? exercise.instruction
  );
}

/** Two or three short overlay sentences for the running guest trial. */
export function startTrialOverlaySteps(exercise: RankedExercise): string[] {
  const dedicated = START_TRIALS.find(
    (trial) => trial.slug === exercise.slug || trial.slug === exercise.id,
  )?.overlay;
  return dedicated ? [...dedicated] : exercise.steps.slice(0, 3);
}

export function startTrialProgress(
  trials: readonly RankedExercise[],
  completed: ReadonlySet<string>,
): { done: number; total: number } {
  return {
    done: trials.filter((exercise) => completed.has(exercise.id)).length,
    total: trials.length,
  };
}
