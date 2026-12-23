/**
 * Curated starter templates. The same rows are seeded into the `templates`
 * table; this file is the source for that seed and for the engine tests.
 * All content is original and stored as scale degrees and events.
 */
import type { ExerciseContent, LickContent, TemplateType } from "./content";
import type { ProgressionContent } from "./progression";

export interface SeedTemplate {
  id: string;
  type: TemplateType;
  title: string;
  description: string;
  difficulty: number;
  content: ProgressionContent | LickContent | ExerciseContent;
}

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const SEED_PROGRESSIONS: (SeedTemplate & { content: ProgressionContent })[] = [
  {
    id: id(1),
    type: "progression",
    title: "I – V – vi – IV",
    description: "Die Pop-Folge schlechthin: hell, offen und sofort vertraut.",
    difficulty: 1,
    content: { mode: "major", chords: [{ root: "1", quality: "maj" }, { root: "5", quality: "maj" }, { root: "6", quality: "m" }, { root: "4", quality: "maj" }] },
  },
  {
    id: id(2),
    type: "progression",
    title: "vi – IV – I – V",
    description: "Dieselben Akkorde, aber mit Moll-Einstieg – klingt sehnsüchtiger.",
    difficulty: 1,
    content: { mode: "major", chords: [{ root: "6", quality: "m" }, { root: "4", quality: "maj" }, { root: "1", quality: "maj" }, { root: "5", quality: "maj" }] },
  },
  {
    id: id(3),
    type: "progression",
    title: "I – vi – IV – V",
    description: "Der klassische Turnaround mit klarer Spannung zurück zur Tonika.",
    difficulty: 1,
    content: { mode: "major", chords: [{ root: "1", quality: "maj" }, { root: "6", quality: "m" }, { root: "4", quality: "maj" }, { root: "5", quality: "maj" }] },
  },
  {
    id: id(4),
    type: "progression",
    title: "ii – V – I",
    description: "Die stärkste Kadenz in Dur – ideal, um Zieltöne zu üben.",
    difficulty: 2,
    content: { mode: "major", chords: [{ root: "2", quality: "m" }, { root: "5", quality: "maj" }, { root: "1", quality: "maj" }, { root: "1", quality: "maj" }] },
  },
  {
    id: id(5),
    type: "progression",
    title: "I – IV – vi – V",
    description: "Treibende Rock-Folge, die auf der Dominante offen bleibt.",
    difficulty: 1,
    content: { mode: "major", chords: [{ root: "1", quality: "maj" }, { root: "4", quality: "maj" }, { root: "6", quality: "m" }, { root: "5", quality: "maj" }] },
  },
  {
    id: id(6),
    type: "progression",
    title: "i – VI – III – VII",
    description: "Die große Moll-Hymne: dunkel im Einstieg, weit im Refrain.",
    difficulty: 1,
    content: { mode: "minor", chords: [{ root: "1", quality: "m" }, { root: "b6", quality: "maj" }, { root: "b3", quality: "maj" }, { root: "b7", quality: "maj" }] },
  },
  {
    id: id(7),
    type: "progression",
    title: "i – iv – V",
    description: "Moll mit Dur-Dominante – der Leitton zieht zurück zur Tonika.",
    difficulty: 2,
    content: { mode: "minor", chords: [{ root: "1", quality: "m" }, { root: "4", quality: "m" }, { root: "5", quality: "maj" }, { root: "5", quality: "maj" }] },
  },
  {
    id: id(8),
    type: "progression",
    title: "i – VII – VI – V",
    description: "Absteigende Moll-Kadenz mit spanischem Einschlag.",
    difficulty: 2,
    content: { mode: "minor", chords: [{ root: "1", quality: "m" }, { root: "b7", quality: "maj" }, { root: "b6", quality: "maj" }, { root: "5", quality: "maj" }] },
  },
];

export const SEED_LICKS: (SeedTemplate & { content: LickContent })[] = [
  {
    id: id(101),
    type: "lick",
    title: "Frage in Moll",
    description: "Aufsteigende Pentatonik mit Bending – endet ruhig auf dem Grundton.",
    difficulty: 2,
    content: {
      mode: "minor", scale: "minorPentatonic", beats: 4,
      events: [
        { start: 0, duration: 0.5, degree: "5", octave: -1 },
        { start: 0.5, duration: 0.5, degree: "b7", octave: -1 },
        { start: 1, duration: 0.5, degree: "1" },
        { start: 1.5, duration: 0.5, degree: "b3", articulation: "hammer" },
        { start: 2, duration: 1, degree: "4", articulation: "bend", bendSemitones: 2 },
        { start: 3, duration: 1, degree: "1", articulation: "vibrato", target: true },
      ],
    },
  },
  {
    id: id(102),
    type: "lick",
    title: "Blue Note streifen",
    description: "Die b5 nur kurz berühren, dann auf dem Grundton ausruhen.",
    difficulty: 2,
    content: {
      mode: "minor", scale: "blues", beats: 4,
      events: [
        { start: 0, duration: 0.5, degree: "4" },
        { start: 0.5, duration: 0.5, degree: "b5", articulation: "slide" },
        { start: 1, duration: 0.5, degree: "4", articulation: "pull" },
        { start: 1.5, duration: 0.5, degree: "b3" },
        { start: 2, duration: 1, degree: "1", articulation: "vibrato", target: true },
        { start: 3, duration: 1 },
      ],
    },
  },
  {
    id: id(103),
    type: "lick",
    title: "Terz-Landung in Moll",
    description: "Schrittweise hinauf zur Moll-Terz und dort stehen bleiben.",
    difficulty: 1,
    content: {
      mode: "minor", scale: "naturalMinor", beats: 4,
      events: [
        { start: 0, duration: 0.5 },
        { start: 0.5, duration: 0.5, degree: "5", octave: -1 },
        { start: 1, duration: 0.5, degree: "b7", octave: -1 },
        { start: 1.5, duration: 0.5, degree: "1" },
        { start: 2, duration: 0.5, degree: "2" },
        { start: 2.5, duration: 1.5, degree: "b3", articulation: "vibrato", target: true },
      ],
    },
  },
  {
    id: id(104),
    type: "lick",
    title: "Drei-Ton-Motiv",
    description: "Nur drei Töne und eine Pause – wirkt durch den Rhythmus.",
    difficulty: 1,
    content: {
      mode: "minor", scale: "minorPentatonic", beats: 4,
      events: [
        { start: 0, duration: 1, degree: "b3" },
        { start: 1, duration: 1 },
        { start: 2, duration: 0.5, degree: "4" },
        { start: 2.5, duration: 0.5, degree: "b3", articulation: "pull" },
        { start: 3, duration: 1, degree: "1", articulation: "vibrato", target: true },
      ],
    },
  },
  {
    id: id(105),
    type: "lick",
    title: "Aufstieg zur Dur-Terz",
    description: "Dur-Pentatonik hinauf, die Terz ist das Ziel.",
    difficulty: 1,
    content: {
      mode: "major", scale: "majorPentatonic", beats: 4,
      events: [
        { start: 0, duration: 0.5, degree: "5", octave: -1 },
        { start: 0.5, duration: 0.5, degree: "6", octave: -1 },
        { start: 1, duration: 0.5, degree: "1" },
        { start: 1.5, duration: 0.5, degree: "2", articulation: "hammer" },
        { start: 2, duration: 2, degree: "3", articulation: "vibrato", target: true },
      ],
    },
  },
  {
    id: id(106),
    type: "lick",
    title: "Ganzton-Bending in Dur",
    description: "Die Sekunde zur Terz ziehen, dann entspannt absteigen.",
    difficulty: 2,
    content: {
      mode: "major", scale: "majorPentatonic", beats: 4,
      events: [
        { start: 0, duration: 1, degree: "2", articulation: "bend", bendSemitones: 2 },
        { start: 1, duration: 0.5, degree: "1" },
        { start: 1.5, duration: 0.5, degree: "6", octave: -1 },
        { start: 2, duration: 1, degree: "5", octave: -1, articulation: "vibrato", target: true },
        { start: 3, duration: 1 },
      ],
    },
  },
  {
    id: id(107),
    type: "lick",
    title: "Sexte als Farbe",
    description: "Über die Quinte zur Sexte, dann zurück zum Grundton.",
    difficulty: 2,
    content: {
      mode: "major", scale: "majorPentatonic", beats: 4,
      events: [
        { start: 0, duration: 0.5, degree: "3" },
        { start: 0.5, duration: 0.5, degree: "5" },
        { start: 1, duration: 1, degree: "6", articulation: "vibrato" },
        { start: 2, duration: 0.5, degree: "5", articulation: "pull" },
        { start: 2.5, duration: 0.5, degree: "3" },
        { start: 3, duration: 1, degree: "1", target: true },
      ],
    },
  },
  {
    id: id(108),
    type: "lick",
    title: "Pause als Stilmittel",
    description: "Kurze Phrase, bewusste Stille, kurze Antwort.",
    difficulty: 1,
    content: {
      mode: "major", scale: "major", beats: 4,
      events: [
        { start: 0, duration: 0.5, degree: "1" },
        { start: 0.5, duration: 0.5, degree: "2" },
        { start: 1, duration: 1, degree: "3" },
        { start: 2, duration: 1 },
        { start: 3, duration: 0.5, degree: "2" },
        { start: 3.5, duration: 0.5, degree: "1", target: true },
      ],
    },
  },
];

export const SEED_EXERCISES: (SeedTemplate & { content: ExerciseContent })[] = [
  {
    id: id(201),
    type: "target_note",
    title: "Lande auf der Terz",
    description: "Triff bei jedem Akkordwechsel die Terz des neuen Akkords.",
    difficulty: 1,
    content: {
      tone: "third",
      steps: [
        "Starte den Loop und höre eine Runde nur zu.",
        "Spiele pro Akkord nur einen Ton: die markierte Terz, genau auf die Eins.",
        "Verbinde die Terzen mit ein bis zwei Tönen davor.",
      ],
    },
  },
  {
    id: id(202),
    type: "target_note",
    title: "Grundton als Anker",
    description: "Finde in der aktuellen Lage zu jedem Akkord den Grundton.",
    difficulty: 1,
    content: {
      tone: "root",
      steps: [
        "Spiele auf jede Eins den Grundton des neuen Akkords.",
        "Wechsle die Oktave: einmal tief, einmal hoch.",
        "Nähere dich dem Grundton von einem Halbton darunter.",
      ],
    },
  },
  {
    id: id(203),
    type: "target_note",
    title: "Quinte als offene Frage",
    description: "Die Quinte klingt stabil, aber offen – gut für Phrasenenden.",
    difficulty: 2,
    content: {
      tone: "fifth",
      steps: [
        "Beende jede Phrase auf der Quinte des neuen Akkords.",
        "Halte den Ton einen ganzen Takt mit Vibrato.",
        "Vergleiche: Wie klingt dieselbe Phrase mit Ende auf der Terz?",
      ],
    },
  },
  {
    id: id(204),
    type: "target_note",
    title: "Septime als Farbe",
    description: "Lande auf der Septime, wo der Akkord eine hat – sonst auf der Terz.",
    difficulty: 3,
    content: {
      tone: "seventh",
      steps: [
        "Suche die markierte Septime in deiner Lage.",
        "Spiele sie kurz vor dem Wechsel an und löse sie einen Schritt abwärts auf.",
        "Baue daraus eine zweitaktige Phrase.",
      ],
    },
  },
  {
    id: id(301),
    type: "phrasing",
    title: "Drei Töne, viel Luft",
    description: "Nutze nur drei Töne und lasse bewusst Pausen.",
    difficulty: 1,
    content: {
      maxNotes: 3,
      steps: [
        "Wähle drei benachbarte Töne der Pentatonik.",
        "Spiele einen Takt, pausiere einen Takt.",
        "Verändere nur den Rhythmus, nicht die Töne.",
      ],
    },
  },
  {
    id: id(302),
    type: "phrasing",
    title: "Frage und Antwort",
    description: "Zwei Takte Frage, zwei Takte Antwort – wie im Gespräch.",
    difficulty: 2,
    content: {
      steps: [
        "Spiele eine kurze Phrase, die offen endet (nicht auf dem Grundton).",
        "Antworte mit demselben Rhythmus und ende auf einem Akkordton.",
        "Tausche die Rollen: Antwort zuerst, dann Frage.",
      ],
    },
  },
  {
    id: id(303),
    type: "phrasing",
    title: "Ein Rhythmus, neue Töne",
    description: "Behalte ein rhythmisches Motiv und passe die Töne an jeden Akkord an.",
    difficulty: 2,
    content: {
      steps: [
        "Klopfe ein Motiv aus drei bis vier Anschlägen.",
        "Spiele es über den ersten Akkord mit Akkordtönen.",
        "Wiederhole den Rhythmus über jeden weiteren Akkord mit dessen Tönen.",
      ],
    },
  },
  {
    id: id(304),
    type: "phrasing",
    title: "Ein Ton pro Takt",
    description: "Ein langer Ton mit Bending oder Vibrato sagt oft mehr als zehn schnelle.",
    difficulty: 1,
    content: {
      maxNotes: 1,
      steps: [
        "Spiele pro Takt genau einen Ton und halte ihn aus.",
        "Forme ihn: erst gerade, dann mit Vibrato, dann mit Bending hinein.",
        "Wähle den Ton so, dass er zum Akkord gehört.",
      ],
    },
  },
];

export const SEED_TEMPLATES: SeedTemplate[] = [...SEED_PROGRESSIONS, ...SEED_LICKS, ...SEED_EXERCISES];
