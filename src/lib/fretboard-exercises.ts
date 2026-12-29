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
}

/**
 * Catalog order is the tie breaker inside a level.
 * Add or reorder entries here; the page sorts by level, then by this list.
 */
export const FRETBOARD_EXERCISES: FretboardExercise[] = [
  {
    id: "fretboard-strings-up",
    level: 1,
    title: "Saiten vorwärts benennen",
    instruction:
      "Gehe jede Saite von der offenen Saite bis zum höchsten Bund. Benenne jeden Ton laut und klicke ihn auf dem Griffbrett an.",
    steps: [
      "Tiefe E-Saite vorwärts",
      "A-Saite vorwärts",
      "D-Saite vorwärts",
      "G-Saite vorwärts",
      "B-Saite vorwärts",
      "Hohe E-Saite vorwärts",
    ],
    kind: "strings",
    direction: "up",
    position: null,
    hideLabels: true,
  },
  {
    id: "fretboard-strings-down",
    level: 2,
    title: "Saiten rückwärts benennen",
    instruction:
      "Gehe jede Saite vom höchsten Bund zurück zur offenen Saite. Benenne jeden Ton laut und klicke ihn an.",
    steps: [
      "Tiefe E-Saite rückwärts",
      "A-Saite rückwärts",
      "D-Saite rückwärts",
      "G-Saite rückwärts",
      "B-Saite rückwärts",
      "Hohe E-Saite rückwärts",
    ],
    kind: "strings",
    direction: "down",
    position: null,
    hideLabels: true,
  },
  {
    id: "fretboard-minor-pentatonic",
    level: 3,
    title: "Moll-Pentatonik in einer Lage",
    instruction:
      "Spiele die Moll-Pentatonik in der angezeigten Lage. Finde zuerst den Grundton, dann die Lage hinauf und hinunter.",
    steps: [
      "Grundton in der Lage finden und spielen",
      "Lage einmal hinauf spielen",
      "Lage einmal hinunter spielen",
    ],
    kind: "scale",
    mode: "minor",
    scale: "minorPentatonic",
    position: 7,
    defaultRootPc: 4,
  },
  {
    id: "fretboard-random-notes",
    level: 4,
    title: "Zufallstöne finden",
    instruction:
      "Die App nennt einen Ton. Spiele ihn auf der Gitarre und klicke dieselbe Stelle auf dem Griffbrett an.",
    steps: [
      "Acht genannte Töne spielen und anklicken",
      "Dieselben Töne auf einer anderen Saite wiederholen",
    ],
    kind: "random",
    position: null,
    hideLabels: true,
  },
  {
    id: "fretboard-minor-third",
    level: 5,
    title: "Kleine Terz zu Grundtönen",
    instruction:
      "Spiele jeden Grundton auf der Gitarre und klicke die kleine Terz, auch auf einer zweiten Stelle.",
    steps: [
      "Vier Grundtöne mit ihrer kleinen Terz spielen",
      "Dieselbe Folge in einer anderen Lage wiederholen",
    ],
    kind: "intervals",
    interval: "b3",
    mode: "minor",
    position: null,
    hideLabels: true,
    hint: "Kleine Terz: drei Bünde weiter auf derselben Saite. Auf der nächsten Saite liegt sie oft zwei Bünde zurück, außer beim Übergang zur B-Saite.",
  },
  {
    id: "fretboard-fifth",
    level: 6,
    title: "Quinte finden",
    instruction:
      "Spiele jeden Grundton auf der Gitarre und klicke die Quinte, danach dieselbe Quinte an einer zweiten Stelle.",
    steps: ["Quinte eine Saite höher greifen", "Quinte auf demselben Bund weiter oben greifen"],
    kind: "intervals",
    interval: "5",
    mode: "minor",
    position: null,
    hideLabels: true,
    hint: "Powerchord-Quinte: eine Saite höher und zwei Bünde Richtung Korpus. Von der tiefen E-Saite liegt die Quinte auch vier Saiten weiter auf demselben Bund. Vom G- auf den B-Saitenübergang sind es drei Bünde.",
  },
  {
    id: "fretboard-octave",
    level: 7,
    title: "Oktave finden",
    instruction:
      "Spiele jeden Grundton auf der Gitarre und klicke die Oktave, danach dieselbe Oktave an einer zweiten Stelle.",
    steps: ["Oktave zwölf Bünde weiter spielen", "Oktave in der benachbarten Lage spielen"],
    kind: "intervals",
    semitones: 12,
    intervalLabel: "8",
    mode: "minor",
    position: null,
    hideLabels: true,
    hint: "Oktave: zwölf Bünde weiter auf derselben Saite, oder zwei Saiten höher und zwei Bünde Richtung Korpus. Über die B-Saite verschiebt sich die Form um einen Bund.",
  },
  {
    id: "fretboard-major-third",
    level: 8,
    title: "Große Terz finden",
    instruction:
      "Spiele jeden Grundton auf der Gitarre und klicke die große Terz, danach dieselbe große Terz an einer zweiten Stelle.",
    steps: [
      "Große Terz auf derselben Saite spielen",
      "Große Terz in der benachbarten Lage spielen",
    ],
    kind: "intervals",
    interval: "3",
    mode: "major",
    position: null,
    hideLabels: true,
    hint: "Große Terz: vier Bünde weiter auf derselben Saite. Eine Saite höher liegt sie oft einen Bund zurück, außer beim Übergang zur B-Saite.",
  },
  {
    id: "fretboard-major-scale",
    level: 9,
    title: "Dur-Tonleiter in einer Lage",
    instruction:
      "Spiele die Dur-Tonleiter in der offenen Lage vom gewählten Grundton. Hinauf und hinunter.",
    steps: [
      "Grundton finden",
      "Tonleiter in der Lage hinauf spielen",
      "Tonleiter hinunter spielen",
    ],
    kind: "scale",
    mode: "major",
    scale: "major",
    position: 0,
    defaultRootPc: 0,
  },
  {
    id: "fretboard-minor-seventh",
    level: 10,
    title: "Kleine Septime finden",
    instruction:
      "Spiele jeden Grundton auf der Gitarre und klicke die kleine Septime, danach dieselbe kleine Septime an einer zweiten Stelle.",
    steps: [
      "Kleine Septime auf derselben Saite spielen",
      "Kleine Septime auf der Nachbarsaite spielen",
    ],
    kind: "intervals",
    interval: "b7",
    mode: "minor",
    position: null,
    hideLabels: true,
    hint: "Kleine Septime: zwei Bünde zurück auf derselben Saite, oder eine Saite höher und drei Bünde zurück. Über die B-Saite verschiebt sich die Form um einen Bund.",
  },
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
