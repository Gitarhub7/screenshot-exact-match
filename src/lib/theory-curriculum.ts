/**
 * Learning-path copy for /theorie. Formulas stay in theory-content; this file
 * holds the German chapter texts, mnemonics and exercise titles.
 */

export type PracticeArea = "skala" | "akkorde" | "akkordfolge";

export interface TheoryExerciseHint {
  area: PracticeArea;
  titles: readonly string[];
}

export const THEORY_CHAPTERS = [
  { id: "toene", title: "Töne, Bünde, 5. Bund", icon: "tones", tags: ["Griffbrett", "Anker"] },
  { id: "warp", title: "Der G–B-Übergang", icon: "warp", tags: ["G–B", "Versatz"] },
  { id: "intervalle", title: "Intervalle", icon: "intervals", tags: ["Halbton", "Abstand"] },
  { id: "tonleiter", title: "Tonleiter bauen", icon: "scale", tags: ["Dur", "Moll"] },
  { id: "tonart", title: "A-Moll", icon: "key", tags: ["Leitbeispiel"] },
  { id: "skalen", title: "Skalen spielen", icon: "pattern", tags: ["Lage", "Pentatonik"] },
  { id: "dreiklaenge", title: "Dreiklänge", icon: "triad", tags: ["1–3–5"] },
  { id: "lagen", title: "Akkorde in allen Lagen", icon: "chords", tags: ["Formel"] },
  { id: "septimen", title: "Septakkorde und vermindert", icon: "seventh", tags: ["Farbe"] },
  { id: "variationen", title: "Akkordvariationen", icon: "variation", tags: ["Sus", "Power"] },
  { id: "licks", title: "Licks, Solos, Improvisation", icon: "lick", tags: ["Zielton"] },
  { id: "modi", title: "Kirchentonarten", icon: "modes", tags: ["Spezial"] },
] as const;

export type TheoryChapterId = (typeof THEORY_CHAPTERS)[number]["id"];
export type TheoryChapterIcon = (typeof THEORY_CHAPTERS)[number]["icon"];

export const LEARNING_PATH = [
  { step: "Töne finden", chapters: "1 und 2", exercise: "Saiten vorwärts benennen" },
  { step: "Abstände hören und greifen", chapters: "3", exercise: "Quinte finden" },
  { step: "Leiter bauen", chapters: "4 und 5", exercise: "Tonleitern aus Intervallen bauen" },
  { step: "Muster spielen", chapters: "6", exercise: "Moll-Pentatonik in einer Lage" },
  { step: "Akkord bauen", chapters: "7 und 8", exercise: "C-Dur als Arpeggio" },
  { step: "Farbe dazunehmen", chapters: "9 und 10", exercise: "Septakkord aus Intervallen bauen" },
  { step: "Über die Folge zielen", chapters: "11", exercise: "Grundton als Anker" },
  { step: "Lick, Solo, frei", chapters: "11", exercise: "Drei Töne, viel Luft" },
] as const;

export const CHAPTER_EXERCISES: Record<(typeof THEORY_CHAPTERS)[number]["id"], TheoryExerciseHint> =
  {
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
