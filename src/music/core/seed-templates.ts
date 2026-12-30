/**
 * Curated starter templates. The same rows are seeded into the `templates`
 * table; this file is the source for that seed and for the engine tests.
 * All content is original and stored as scale degrees and events.
 */
import type { ChordContent, ExerciseContent, LickContent, TemplateType } from "./content";
import type { ChordSpec, ProgressionContent } from "./progression";
import type { ChordQuality, IntervalName } from "./theory";

export interface SeedTemplate {
  id: string;
  type: TemplateType;
  title: string;
  description: string;
  difficulty: number;
  sort_order?: number;
  content: ProgressionContent | LickContent | ChordContent | ExerciseContent;
}

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const chord = (root: IntervalName, quality: ChordQuality): ChordSpec => ({ root, quality });

export const SEED_PROGRESSIONS: (SeedTemplate & {
  content: ProgressionContent;
  sort_order: number;
})[] = [
  {
    id: id(1),
    type: "progression",
    title: "I – V – vi – IV",
    description: "Die Pop-Folge schlechthin: hell, offen und sofort vertraut.",
    difficulty: 1,
    sort_order: 2,
    content: {
      mode: "major",
      chords: [chord("1", "maj"), chord("5", "maj"), chord("6", "m"), chord("4", "maj")],
    },
  },
  {
    id: id(2),
    type: "progression",
    title: "vi – IV – I – V",
    description: "Dieselben Akkorde, aber mit Moll-Einstieg – klingt sehnsüchtiger.",
    difficulty: 1,
    sort_order: 5,
    content: {
      mode: "major",
      chords: [chord("6", "m"), chord("4", "maj"), chord("1", "maj"), chord("5", "maj")],
    },
  },
  {
    id: id(3),
    type: "progression",
    title: "I – vi – IV – V",
    description: "Der klassische Turnaround mit klarer Spannung zurück zur Tonika.",
    difficulty: 1,
    sort_order: 3,
    content: {
      mode: "major",
      chords: [chord("1", "maj"), chord("6", "m"), chord("4", "maj"), chord("5", "maj")],
    },
  },
  {
    id: id(4),
    type: "progression",
    title: "ii – V – I",
    description: "Die stärkste Kadenz in Dur – ideal, um Zieltöne zu üben.",
    difficulty: 2,
    sort_order: 6,
    content: {
      mode: "major",
      chords: [chord("2", "m"), chord("5", "maj"), chord("1", "maj"), chord("1", "maj")],
    },
  },
  {
    id: id(5),
    type: "progression",
    title: "I – IV – vi – V",
    description: "Treibende Rock-Folge, die auf der Dominante offen bleibt.",
    difficulty: 1,
    sort_order: 4,
    content: {
      mode: "major",
      chords: [chord("1", "maj"), chord("4", "maj"), chord("6", "m"), chord("5", "maj")],
    },
  },
  {
    id: id(6),
    type: "progression",
    title: "i – VI – III – VII",
    description: "Die große Moll-Hymne: dunkel im Einstieg, weit im Refrain.",
    difficulty: 1,
    sort_order: 2,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("b6", "maj"), chord("b3", "maj"), chord("b7", "maj")],
    },
  },
  {
    id: id(7),
    type: "progression",
    title: "i – iv – V",
    description: "Moll mit Dur-Dominante – der Leitton zieht zurück zur Tonika.",
    difficulty: 2,
    sort_order: 5,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("4", "m"), chord("5", "maj"), chord("5", "maj")],
    },
  },
  {
    id: id(8),
    type: "progression",
    title: "i – VII – VI – V",
    description: "Absteigende Moll-Kadenz mit spanischem Einschlag.",
    difficulty: 2,
    sort_order: 4,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("b7", "maj"), chord("b6", "maj"), chord("5", "maj")],
    },
  },
  {
    id: id(9),
    type: "progression",
    title: "I – IV – V",
    description: "Drei Akkorde, der ruhigste Einstieg in Dur.",
    difficulty: 1,
    sort_order: 1,
    content: { mode: "major", chords: [chord("1", "maj"), chord("4", "maj"), chord("5", "maj")] },
  },
  {
    id: id(10),
    type: "progression",
    title: "I – iii – IV – V",
    description: "Die Mediante färbt den Weg von der Tonika zur Dominante.",
    difficulty: 2,
    sort_order: 7,
    content: {
      mode: "major",
      chords: [chord("1", "maj"), chord("3", "m"), chord("4", "maj"), chord("5", "maj")],
    },
  },
  {
    id: id(11),
    type: "progression",
    title: "I – Vsus4 – V – IV",
    description: "Die Vorhaltsquarte öffnet die Dominante, bevor sie sich auflöst.",
    difficulty: 2,
    sort_order: 8,
    content: {
      mode: "major",
      chords: [chord("1", "maj"), chord("5", "sus4"), chord("5", "maj"), chord("4", "maj")],
    },
  },
  {
    id: id(12),
    type: "progression",
    title: "Iadd9 – vi – IVadd9 – V",
    description: "Die bekannte Pop-Bewegung mit offenen Add9-Farben.",
    difficulty: 3,
    sort_order: 9,
    content: {
      mode: "major",
      chords: [chord("1", "add9"), chord("6", "m"), chord("4", "add9"), chord("5", "maj")],
    },
  },
  {
    id: id(13),
    type: "progression",
    title: "Imaj7 – vi7 – ii7 – V7",
    description: "Kurze Kadenz mit großen und kleinen Septimen.",
    difficulty: 3,
    sort_order: 10,
    content: {
      mode: "major",
      chords: [chord("1", "maj7"), chord("6", "m7"), chord("2", "m7"), chord("5", "7")],
    },
  },
  {
    id: id(14),
    type: "progression",
    title: "Helle Doppelschleife",
    description:
      "Acht Takte Pop: erst die offene Viererkette, dann Tonika, Dominante, Subdominante und wieder Dominante.",
    difficulty: 3,
    sort_order: 11,
    content: {
      mode: "major",
      chords: [
        chord("1", "maj"),
        chord("5", "maj"),
        chord("6", "m"),
        chord("4", "maj"),
        chord("1", "maj"),
        chord("5", "maj"),
        chord("4", "maj"),
        chord("5", "maj"),
      ],
    },
  },
  {
    id: id(15),
    type: "progression",
    title: "Absteigende Basslinie",
    description:
      "Acht Takte mit fallendem Bass von der Tonika über die Medianten zurück zur Dominante.",
    difficulty: 4,
    sort_order: 12,
    content: {
      mode: "major",
      chords: [
        chord("1", "maj"),
        chord("5", "maj"),
        chord("6", "m"),
        chord("3", "m"),
        chord("4", "maj"),
        chord("1", "maj"),
        chord("4", "maj"),
        chord("5", "maj"),
      ],
    },
  },
  {
    id: id(16),
    type: "progression",
    title: "Kreis bis zur Kadenz",
    description: "Sieben Takte durch Mediante, Mollparallele und Subdominante bis zur Kadenz.",
    difficulty: 4,
    sort_order: 13,
    content: {
      mode: "major",
      chords: [
        chord("1", "maj"),
        chord("3", "m"),
        chord("6", "m"),
        chord("4", "maj"),
        chord("2", "m"),
        chord("5", "maj"),
        chord("1", "maj"),
      ],
    },
  },
  {
    id: id(17),
    type: "progression",
    title: "Acht Takte Rockform",
    description: "Zwei Durchgänge einer treibenden Rockfolge, der zweite schließt auf der Tonika.",
    difficulty: 5,
    sort_order: 14,
    content: {
      mode: "major",
      chords: [
        chord("1", "maj"),
        chord("4", "maj"),
        chord("6", "m"),
        chord("5", "maj"),
        chord("1", "maj"),
        chord("4", "maj"),
        chord("5", "maj"),
        chord("1", "maj"),
      ],
    },
  },
  {
    id: id(18),
    type: "progression",
    title: "Lange Form mit Septimen",
    description:
      "Acht Takte Popform, in denen Septimen die Stufen färben und die Dominante spannt.",
    difficulty: 5,
    sort_order: 15,
    content: {
      mode: "major",
      chords: [
        chord("1", "maj7"),
        chord("5", "maj"),
        chord("6", "m7"),
        chord("3", "m7"),
        chord("4", "maj7"),
        chord("1", "maj"),
        chord("2", "m7"),
        chord("5", "7"),
      ],
    },
  },
  {
    id: id(19),
    type: "progression",
    title: "i – VII – VI – VII",
    description: "Vier Akkorde in natürlichem Moll, ohne Dur-Dominante.",
    difficulty: 1,
    sort_order: 1,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("b7", "maj"), chord("b6", "maj"), chord("b7", "maj")],
    },
  },
  {
    id: id(20),
    type: "progression",
    title: "i – iv – VII – III",
    description: "Mollpendel zwischen Tonika, Subdominante und den großen Stufen.",
    difficulty: 1,
    sort_order: 3,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("4", "m"), chord("b7", "maj"), chord("b3", "maj")],
    },
  },
  {
    id: id(21),
    type: "progression",
    title: "i – VI – iv – V",
    description: "Von der Moll-Tonika über die große Sexte zur Dominante.",
    difficulty: 2,
    sort_order: 6,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("b6", "maj"), chord("4", "m"), chord("5", "maj")],
    },
  },
  {
    id: id(22),
    type: "progression",
    title: "i – III – VII – VI",
    description: "Helle Dur-Stufen über einem Moll-Einstieg, der Schluss bleibt offen.",
    difficulty: 2,
    sort_order: 7,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("b3", "maj"), chord("b7", "maj"), chord("b6", "maj")],
    },
  },
  {
    id: id(23),
    type: "progression",
    title: "i – iv – V7 – i",
    description: "Die Dominantseptime zieht klar zurück in die Moll-Tonika.",
    difficulty: 3,
    sort_order: 8,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("4", "m"), chord("5", "7"), chord("1", "m")],
    },
  },
  {
    id: id(24),
    type: "progression",
    title: "i – VIadd9 – III – VIIsus4",
    description: "Moll-Hymne mit Add9 und einem Vorhalt auf der siebten Stufe.",
    difficulty: 3,
    sort_order: 9,
    content: {
      mode: "minor",
      chords: [chord("1", "m"), chord("b6", "add9"), chord("b3", "maj"), chord("b7", "sus4")],
    },
  },
  {
    id: id(25),
    type: "progression",
    title: "i7 – iv7 – V7 – i",
    description: "Mollkadenz mit kleinen Septimen und Dur-Dominantseptime.",
    difficulty: 3,
    sort_order: 10,
    content: {
      mode: "minor",
      chords: [chord("1", "m7"), chord("4", "m7"), chord("5", "7"), chord("1", "m")],
    },
  },
  {
    id: id(26),
    type: "progression",
    title: "Weite Mollwanderung",
    description:
      "Acht Takte Moll-Rock: Dur-Dominante, fallende Dur-Stufen, große IV und Rückkehr über iv zur Dominante.",
    difficulty: 4,
    sort_order: 11,
    content: {
      mode: "minor",
      chords: [
        chord("1", "m"),
        chord("5", "maj"),
        chord("b7", "maj"),
        chord("4", "maj"),
        chord("b6", "maj"),
        chord("b3", "maj"),
        chord("4", "m"),
        chord("5", "maj"),
      ],
    },
  },
  {
    id: id(27),
    type: "progression",
    title: "Dunkle Achterschleife",
    description: "Die Moll-Hymne zweimal, der zweite Durchgang biegt über iv zur Dominante.",
    difficulty: 4,
    sort_order: 12,
    content: {
      mode: "minor",
      chords: [
        chord("1", "m"),
        chord("b6", "maj"),
        chord("b3", "maj"),
        chord("b7", "maj"),
        chord("1", "m"),
        chord("b6", "maj"),
        chord("4", "m"),
        chord("5", "maj"),
      ],
    },
  },
  {
    id: id(28),
    type: "progression",
    title: "Abstieg und Rückkehr",
    description: "Andalusischer Abstieg, dann derselbe Weg mit Wendung über iv zur Dominante.",
    difficulty: 4,
    sort_order: 13,
    content: {
      mode: "minor",
      chords: [
        chord("1", "m"),
        chord("b7", "maj"),
        chord("b6", "maj"),
        chord("5", "maj"),
        chord("1", "m"),
        chord("b7", "maj"),
        chord("4", "m"),
        chord("5", "maj"),
      ],
    },
  },
  {
    id: id(29),
    type: "progression",
    title: "Lange Mollkadenz",
    description:
      "Acht Takte durch Subdominante, Dur-Stufen und den verminderten Schritt zur Dominante.",
    difficulty: 5,
    sort_order: 14,
    content: {
      mode: "minor",
      chords: [
        chord("1", "m"),
        chord("4", "m"),
        chord("b7", "maj"),
        chord("b3", "maj"),
        chord("b6", "maj"),
        chord("2", "dim"),
        chord("5", "maj"),
        chord("1", "m"),
      ],
    },
  },
  {
    id: id(30),
    type: "progression",
    title: "Mollform mit Farben",
    description:
      "Acht Takte Moll mit Septimen, Add9 und Dominantseptime vor der letzten Dominante.",
    difficulty: 5,
    sort_order: 15,
    content: {
      mode: "minor",
      chords: [
        chord("1", "m7"),
        chord("b6", "maj"),
        chord("b3", "add9"),
        chord("b7", "maj"),
        chord("4", "m7"),
        chord("5", "7"),
        chord("1", "m"),
        chord("5", "maj"),
      ],
    },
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
      mode: "minor",
      scale: "minorPentatonic",
      beats: 4,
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
      mode: "minor",
      scale: "blues",
      beats: 4,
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
      mode: "minor",
      scale: "naturalMinor",
      beats: 4,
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
      mode: "minor",
      scale: "minorPentatonic",
      beats: 4,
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
      mode: "major",
      scale: "majorPentatonic",
      beats: 4,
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
      mode: "major",
      scale: "majorPentatonic",
      beats: 4,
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
      mode: "major",
      scale: "majorPentatonic",
      beats: 4,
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
      mode: "major",
      scale: "major",
      beats: 4,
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

const lickDefaults = {
  bars: 1,
  meter: "4/4" as const,
  bpmMin: 60,
  bpmMax: 100,
  transposable: true,
  position: 5,
  maxFret: 15,
  guitarType: "western" as const,
};

export const SEED_SOLOS: (SeedTemplate & { content: LickContent; type: "solo" })[] = [
  {
    id: id(401),
    type: "solo",
    title: "Moll-Solo über vier Takte",
    description: "Eine ruhige Melodie über vier Takte, die auf dem Grundton schließt.",
    difficulty: 3,
    sort_order: 1,
    content: {
      ...lickDefaults,
      bars: 4,
      beats: 16,
      mode: "minor",
      scale: "minorPentatonic",
      originalKey: "Am",
      targetTone: "1",
      techniques: ["vibrato"],
      events: [
        { start: 0, duration: 1, degree: "1" },
        { start: 1, duration: 1, degree: "b3" },
        { start: 2, duration: 1, degree: "4" },
        { start: 3, duration: 1, degree: "5" },
        { start: 4, duration: 1, degree: "b7" },
        { start: 5, duration: 1, degree: "5" },
        { start: 6, duration: 2, degree: "4" },
        { start: 8, duration: 1, degree: "b3" },
        { start: 9, duration: 1, degree: "1" },
        { start: 10, duration: 2, degree: "b7", octave: -1 },
        { start: 12, duration: 1, degree: "5", octave: -1 },
        { start: 13, duration: 1, degree: "b3" },
        { start: 14, duration: 2, degree: "1", articulation: "vibrato", target: true },
      ],
    },
  },
  {
    id: id(402),
    type: "solo",
    title: "Dur-Solo mit Terzschluss",
    description: "Vier Takte Dur-Pentatonik, der Schluss bleibt auf der Terz.",
    difficulty: 3,
    sort_order: 2,
    content: {
      ...lickDefaults,
      bars: 4,
      beats: 16,
      mode: "major",
      scale: "majorPentatonic",
      originalKey: "C",
      targetTone: "3",
      techniques: ["hammer", "vibrato"],
      events: [
        { start: 0, duration: 0.5, degree: "5", octave: -1 },
        { start: 0.5, duration: 0.5, degree: "6", octave: -1 },
        { start: 1, duration: 1, degree: "1" },
        { start: 2, duration: 1, degree: "2", articulation: "hammer" },
        { start: 3, duration: 1, degree: "3" },
        { start: 4, duration: 1, degree: "5" },
        { start: 5, duration: 1, degree: "6" },
        { start: 6, duration: 2, degree: "5" },
        { start: 8, duration: 1, degree: "3" },
        { start: 9, duration: 1, degree: "2" },
        { start: 10, duration: 2, degree: "1" },
        { start: 12, duration: 1, degree: "6", octave: -1 },
        { start: 13, duration: 1, degree: "1" },
        { start: 14, duration: 2, degree: "3", articulation: "vibrato", target: true },
      ],
    },
  },
];

export const SEED_CHORDS: (SeedTemplate & { content: ChordContent; type: "chord" })[] = [
  {
    id: id(501),
    type: "chord",
    title: "C-Dur offen",
    description: "Offener C-Dur-Griff mit Grundton im Bass.",
    difficulty: 1,
    sort_order: 1,
    content: {
      mode: "major",
      quality: "maj",
      root: "1",
      originalKey: "C",
      transposable: true,
      position: 0,
      maxFret: 15,
      guitarType: "western",
      techniques: [],
      allowInversion: false,
      frets: [null, 3, 2, 0, 1, 0],
    },
  },
  {
    id: id(502),
    type: "chord",
    title: "A-Moll offen",
    description: "Offener A-Moll-Griff, gut als Ausgangspunkt für den Akkordbuilder.",
    difficulty: 1,
    sort_order: 2,
    content: {
      mode: "minor",
      quality: "m",
      root: "1",
      originalKey: "Am",
      transposable: true,
      position: 0,
      maxFret: 15,
      guitarType: "western",
      techniques: [],
      allowInversion: false,
      frets: [null, 0, 2, 2, 1, 0],
    },
  },
];

export const SEED_TEMPLATES: SeedTemplate[] = [
  ...SEED_PROGRESSIONS,
  ...SEED_LICKS.map((lick) => ({
    ...lick,
    sort_order: lick.sort_order ?? Number(lick.id.slice(-3)) - 100,
    content: {
      ...lickDefaults,
      originalKey: lick.content.mode === "major" ? "C" : "Am",
      targetTone: lick.content.events.find((event) => event.target)?.degree ?? "1",
      techniques: [
        ...new Set(
          lick.content.events
            .map((event) => event.articulation)
            .filter((value): value is NonNullable<typeof value> => Boolean(value)),
        ),
      ],
      ...lick.content,
    },
  })),
  ...SEED_SOLOS,
  ...SEED_CHORDS,
  ...SEED_EXERCISES,
];
