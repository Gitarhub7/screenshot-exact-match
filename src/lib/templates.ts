import type { Template } from "@/lib/data";
import {
  type ChordContent,
  type ExerciseContent,
  type LickContent,
  parseChordContent,
  parseExerciseContent,
  parseLickContent,
  parseProgressionContent,
} from "@/music/core/content";
import type { ProgressionContent } from "@/music/core/progression";

export interface Parsed<T> {
  template: Template;
  content: T;
}

function collect<T>(templates: Template[], type: string, parse: (value: unknown) => T | null): Parsed<T>[] {
  const result: Parsed<T>[] = [];
  for (const template of templates) {
    if (template.type !== type) continue;
    const content = parse(template.content);
    if (content) result.push({ template, content });
  }
  return result;
}

export const progressionTemplates = (templates: Template[]): Parsed<ProgressionContent>[] =>
  collect(templates, "progression", parseProgressionContent);
export const lickTemplates = (templates: Template[]): Parsed<LickContent>[] =>
  collect(templates, "lick", parseLickContent);
export const soloTemplates = (templates: Template[]): Parsed<LickContent>[] =>
  collect(templates, "solo", parseLickContent);
export const chordTemplates = (templates: Template[]): Parsed<ChordContent>[] =>
  collect(templates, "chord", parseChordContent);
export const melodyTemplates = (templates: Template[]): Parsed<LickContent>[] => [
  ...lickTemplates(templates),
  ...soloTemplates(templates),
];
export const targetExercises = (templates: Template[]): Parsed<ExerciseContent>[] =>
  collect(templates, "target_note", parseExerciseContent);
export const phrasingExercises = (templates: Template[]): Parsed<ExerciseContent>[] =>
  collect(templates, "phrasing", parseExerciseContent);

export const SKILL_LEVELS = [
  { value: "advanced", label: "Fortgeschritten", hint: "Akkorde, Barrés und Pentatonik sitzen" },
  { value: "experienced", label: "Erfahren", hint: "Ich spiele regelmäßig Soli und eigene Ideen" },
  { value: "expert", label: "Sehr erfahren", hint: "Ich suche Feinschliff und neue Lagen" },
];

export const LEARNING_GOALS = [
  { value: "all_keys", label: "Frei in allen Tonarten spielen" },
  { value: "own_progressions", label: "Eigene Akkordfolgen schreiben" },
  { value: "target_notes", label: "Soli mit Zieltönen spielen" },
  { value: "fretboard", label: "Das Griffbrett in allen Lagen kennen" },
  { value: "own_songs", label: "Eigene Songs entwickeln" },
];
