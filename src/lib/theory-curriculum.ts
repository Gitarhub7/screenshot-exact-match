/**
 * Chapter copy for /theorie. Formulas stay in theory-content; this file
 * holds the German chapter titles and exercise hints.
 */

export type PracticeArea = "skala" | "akkorde" | "akkordfolge";

export interface TheoryExerciseHint {
  area: PracticeArea;
  titles: readonly string[];
}

export const THEORY_CHAPTERS = [
  { id: "toene", title: "Töne, Bünde, 5. Bund", icon: "tones" },
  { id: "warp", title: "Der G–B-Übergang", icon: "warp" },
  { id: "intervalle", title: "Intervalle", icon: "intervals" },
  { id: "tonart", title: "A-Moll", icon: "key" },
  { id: "skalen", title: "Skalen spielen", icon: "pattern" },
  { id: "dreiklaenge", title: "Dreiklänge", icon: "triad" },
  { id: "lagen", title: "Akkorde in allen Lagen", icon: "chords" },
  { id: "septimen", title: "Septakkorde und vermindert", icon: "seventh" },
  { id: "variationen", title: "Akkordvariationen", icon: "variation" },
  { id: "licks", title: "Licks, Solos, Improvisation", icon: "lick" },
  { id: "modi", title: "Kirchentonarten", icon: "modes", profi: true },
] as const;

export type TheoryChapterId = (typeof THEORY_CHAPTERS)[number]["id"];
export type TheoryChapterIcon = (typeof THEORY_CHAPTERS)[number]["icon"];

export function visibleTheoryChapters(showSpecialModes: boolean) {
  return THEORY_CHAPTERS.filter((chapter) => chapter.id !== "modi" || showSpecialModes);
}

export function theoryChapterIndex(id: TheoryChapterId, showSpecialModes: boolean) {
  return visibleTheoryChapters(showSpecialModes).findIndex((chapter) => chapter.id === id) + 1;
}

export const THEORY_AREAS = [
  {
    id: "griffbrett",
    title: "Griffbrett",
    lead: "Töne finden, den G–B-Übergang sehen und Abstände in Halbtönen zählen.",
  },
  {
    id: "tonleiter",
    title: "Tonleiter",
    lead: "Dur und Moll bauen, A-Moll als Leitbeispiel lesen und Skalen in Lagen spielen.",
  },
  {
    id: "akkorde",
    title: "Akkorde",
    lead: "Dreiklänge vom 5. Bund, Akkorde in jeder Lage, Septimen und Farbvarianten.",
  },
  {
    id: "spielen",
    title: "Spielen",
    lead: "Vom Grundton über den Dreiklang zur Pentatonik, dann Lick, Solo und freies Spiel.",
  },
] as const;

export type TheoryAreaId = (typeof THEORY_AREAS)[number]["id"];

export const CHAPTER_EXERCISES: Record<TheoryChapterId | "tonleiter", TheoryExerciseHint> = {
  toene: {
    area: "skala",
    titles: [
      "Saiten vorwärts benennen",
      "Offene Saiten benennen",
      "Saiten rückwärts benennen",
      "Nachbartöne finden",
      "Grundtöne auf den tiefen Saiten",
      "Zufallstöne finden",
      "Oktave finden",
    ],
  },
  warp: {
    area: "skala",
    titles: [
      "Quinte finden",
      "Kleine Terz zu Grundtönen",
      "Große Terz finden",
      "Oktave finden",
      "Kleine Septime finden",
    ],
  },
  intervalle: {
    area: "skala",
    titles: [
      "Kleine Terz zu Grundtönen",
      "Große Terz finden",
      "Quinte finden",
      "Kleine Septime finden",
      "Oktave finden",
    ],
  },
  tonleiter: {
    area: "skala",
    titles: [
      "Tonleitern aus Intervallen bauen",
      "C-Dur in der offenen Lage",
      "Dur in einer Lage",
      "Moll in einer Lage",
      "Harmonisch Moll in einer Lage",
      "Blues-Tonleiter in einer Lage",
    ],
  },
  tonart: {
    area: "skala",
    titles: [
      "A-Moll über zwei Oktaven",
      "Moll in einer Lage",
      "Moll-Pentatonik in einer Lage",
      "A-Moll halten",
      "A-Moll als Arpeggio",
      "Grundton als Anker",
    ],
  },
  skalen: {
    area: "skala",
    titles: [
      "Moll-Pentatonik in einer Lage",
      "Dur-Pentatonik in einer Lage",
      "Moll in einer Lage",
      "Dur in einer Lage",
      "Zwei Pentatonik-Lagen verbinden",
      "Moll-Pentatonik über das ganze Brett",
      "Drei Töne pro Saite",
      "Lage einen Ganzton versetzen",
      "Motiv eine Quarte höher",
    ],
  },
  dreiklaenge: {
    area: "akkorde",
    titles: [
      "Dreiklang aus Intervallen bauen",
      "C-Dur als Arpeggio",
      "A-Moll als Arpeggio",
      "Arpeggio aus der Moll-Lage",
      "Dreiklänge als Arpeggio",
      "Grundton und Quinte",
      "Lande auf der Terz",
    ],
  },
  lagen: {
    area: "akkorde",
    titles: [
      "C-Dur halten",
      "A-Moll halten",
      "F-Dur mit Barré",
      "Pop-Wechsel C G Am F",
      "Powerchords im Rockpuls",
      "Ein Ton pro Takt",
      "Terz und Quinte im Wechsel",
    ],
  },
  septimen: {
    area: "akkorde",
    titles: [
      "Septakkord aus Intervallen bauen",
      "G7 im Shuffle",
      "A7 als Arpeggio",
      "Am7 im ruhigen Puls",
      "Em7 als Arpeggio",
      "Cmaj7 als Arpeggio",
      "Septime als Farbe",
      "Solo über Guide-Tones",
    ],
  },
  variationen: {
    area: "akkorde",
    titles: [
      "Dsus4 auflösen",
      "Cadd9 im Pop-Anschlag",
      "Asus2 als Arpeggio",
      "Am7 im ruhigen Puls",
    ],
  },
  licks: {
    area: "akkordfolge",
    titles: [
      "Grundton als Anker",
      "Lande auf der Terz",
      "Drei Töne, viel Luft",
      "Ein-Takt-Lick in der Pentatonik",
      "Kurze Frage, kurze Antwort",
      "Freie Improvisation über die Folge",
    ],
  },
  modi: {
    area: "skala",
    titles: ["Dur in einer Lage", "Moll in einer Lage"],
  },
};

export const AREA_LABEL: Record<PracticeArea, string> = {
  skala: "Skala",
  akkorde: "Akkorde",
  akkordfolge: "Akkordfolge",
};
