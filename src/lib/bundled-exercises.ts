import type { ExerciseRecord, ExerciseRules } from "@/lib/exercise-catalog";
import { FRETBOARD_EXERCISES } from "@/lib/fretboard-exercises";
import { SEED_EXERCISES } from "@/music/core/seed-templates";

/**
 * Existing practice guides, used only to seed the bundled catalog.
 * Runtime pages read level, instruction and order from exercise rows.
 */
const PROGRESSION_GUIDES: Record<
  string,
  { level: number; sort_order: number; is_free: boolean; instruction: string }
> = {
  "00000000-0000-4000-8000-000000000202": {
    level: 1,
    sort_order: 1,
    is_free: true,
    instruction:
      "Spiele auf jede Eins den Grundton des neuen Akkords. Die App zeigt die aktuelle Akkordfolge am Griffbrett und lässt den Grundton des nächsten Akkords pulsieren. Die Übung läuft richtig, wenn du den Wechsel hörst und genau diesen Grundton triffst.",
  },
  "00000000-0000-4000-8000-000000000304": {
    level: 1,
    sort_order: 2,
    is_free: false,
    instruction:
      "Spiele pro Takt genau einen Akkordton und halte ihn aus. Die App zeigt den aktuellen Akkord und seine Töne auf dem Griffbrett. Die Übung läuft richtig, wenn jeder Takt nur einen gehaltenen Ton hat und dieser Ton zum Akkord gehört.",
  },
  "00000000-0000-4000-8000-000000000201": {
    level: 2,
    sort_order: 1,
    is_free: true,
    instruction:
      "Triff bei jedem Akkordwechsel die Terz des neuen Akkords. Auf dem Griffbrett pulsiert jeweils die Terz des nächsten Akkords. Die Übung läuft richtig, wenn du auf die Eins des neuen Akkords genau diese Terz spielst.",
  },
  "00000000-0000-4000-8000-000000000301": {
    level: 3,
    sort_order: 1,
    is_free: true,
    instruction:
      "Wähle drei benachbarte Töne und spiele einen Takt, dann einen Takt Pause. Die App zeigt die Akkordfolge und den Begleitloop, damit du die Pausen hörst. Die Übung läuft richtig, wenn du nur diese drei Töne verwendest und die Pause wirklich stehen lässt.",
  },
  "00000000-0000-4000-8000-000000000203": {
    level: 4,
    sort_order: 1,
    is_free: true,
    instruction:
      "Beende jede Phrase auf der Quinte des neuen Akkords. Die App lässt die Quinte des nächsten Akkords auf dem Griffbrett pulsieren. Die Übung läuft richtig, wenn das Phrasenende auf dieser Quinte landet und nicht zufällig auf einem anderen Ton.",
  },
  "00000000-0000-4000-8000-000000000302": {
    level: 5,
    sort_order: 1,
    is_free: false,
    instruction:
      "Spiele zwei Takte Frage und zwei Takte Antwort über dieselbe Akkordfolge. Die App zeigt aktuellen und nächsten Akkord, damit die Antwort auf einem Akkordton landen kann. Die Übung läuft richtig, wenn die Frage offen bleibt und die Antwort denselben Rhythmus mit einem Akkordton schließt.",
  },
  "00000000-0000-4000-8000-000000000303": {
    level: 6,
    sort_order: 1,
    is_free: false,
    instruction:
      "Behalte ein rhythmisches Motiv und passe nur die Töne an jeden Akkord an. Die App zeigt den aktuellen Akkord und seine Akkordtöne auf dem Griffbrett. Die Übung läuft richtig, wenn der Rhythmus gleich bleibt und die Töne mit dem Akkord wechseln.",
  },
  "00000000-0000-4000-8000-000000000204": {
    level: 7,
    sort_order: 1,
    is_free: false,
    instruction:
      "Lande auf der Septime, wo der Akkord eine hat, sonst auf der Terz. Die App pulsiert den passenden Zielton des nächsten Akkords. Die Übung läuft richtig, wenn du den markierten Ton kurz vor dem Wechsel triffst und ihn danach einen Schritt auflöst.",
  },
};

function progressionExercises(): ExerciseRecord[] {
  return SEED_EXERCISES.map((seed) => {
    const guide = PROGRESSION_GUIDES[seed.id];
    const content: ExerciseRules = {};
    if (seed.content.tone) content.tone = seed.content.tone;
    if (seed.content.maxNotes !== undefined) content.maxNotes = seed.content.maxNotes;
    return {
      id: seed.id,
      slug: seed.id,
      category: "progression",
      kind: seed.type === "target_note" ? "target_note" : "phrasing",
      title: seed.title,
      description: seed.description,
      instruction: guide?.instruction ?? seed.description,
      steps: seed.content.steps,
      level: guide?.level ?? seed.difficulty,
      sort_order: guide?.sort_order ?? 1,
      is_free: guide?.is_free ?? false,
      status: "published",
      content,
    };
  });
}

function fretboardScaleExercises(): ExerciseRecord[] {
  return FRETBOARD_EXERCISES.map((exercise, index) => {
    const content: ExerciseRules = {};
    if (exercise.direction) content.direction = exercise.direction;
    if (exercise.mode) content.mode = exercise.mode;
    if (exercise.scale) content.scale = exercise.scale;
    if (exercise.position !== undefined) content.position = exercise.position;
    if (exercise.defaultRootPc !== undefined) content.defaultRootPc = exercise.defaultRootPc;
    if (exercise.interval) content.interval = exercise.interval;
    if (exercise.semitones !== undefined) content.semitones = exercise.semitones;
    if (exercise.intervalLabel) content.intervalLabel = exercise.intervalLabel;
    if (exercise.hideLabels !== undefined) content.hideLabels = exercise.hideLabels;
    if (exercise.hint) content.hint = exercise.hint;
    return {
      id: exercise.id,
      slug: exercise.id,
      category: "fretboard_scale",
      kind: exercise.kind,
      title: exercise.title,
      description: exercise.instruction,
      instruction: exercise.instruction,
      steps: exercise.steps,
      level: exercise.level,
      sort_order: index + 1,
      is_free: false,
      status: "published",
      content,
    };
  });
}

/** Bundled published exercises for guests and for load failures. No fretboard_chord rows. */
export function bundledExercises(): ExerciseRecord[] {
  return [...progressionExercises(), ...fretboardScaleExercises()];
}
