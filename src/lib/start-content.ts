/**
 * Copy of the public homepage. Kept apart from the shared brand slogan and lead,
 * which other pages still show.
 */
import { APP_NAME } from "@/config/app";
import { MAX_BPM, MIN_BPM } from "@/music/core/progression";
import {
  INTERVAL_LABELS,
  INTERVAL_NAMES,
  chordFormula,
  chordSymbol,
  formatNote,
  functionOverChord,
  interval,
  mod,
  notePc,
  scaleNotes,
  type IntervalName,
  type Key,
} from "@/music/core/theory";
import { GUITAR_TYPES, MAX_MAX_FRET, MIN_MAX_FRET } from "@/music/guitar/fretboard";
import { spellPc, type RealizedPiece, type RealizedSegment } from "@/music/guitar/realize";
import { chordFocus, type FretMarker, type LabelMode } from "@/music/guitar/tab";

export const START_PRACTICE_ID = "ueben";

export const START_HERO = {
  title: "Verstehe das Griffbrett.",
  accent: "Spiele frei.",
  subline:
    "Du kennst die Akkorde. Jetzt lernst du, wie du Melodien, Licks und Solos darüber spielen kannst.",
  text: "Entdecke, welche Töne zu einer Akkordfolge passen, wie du daraus Phrasen entwickelst und Schritt für Schritt frei improvisierst.",
  cta: "Jetzt kostenlos üben",
  audience: "Für fortgeschrittene Gitarristen",
} as const;

export const START_HEADLINE = `${START_HERO.title} ${START_HERO.accent}`;

export const START_QUESTIONS = [
  "Welche Töne passen gerade zu diesem Akkord?",
  "Auf welchem Ton soll meine Phrase enden?",
  "Was spiele ich, wenn der Akkord wechselt?",
  "Wie komme ich aus meiner gewohnten Pentatonik-Box heraus?",
  "Warum klingt mein Solo nach Tonleiter und nicht nach Musik?",
  "Wo finde ich dieselben Töne in einer anderen Lage?",
] as const;

export const START_PRINCIPLES = [
  {
    title: "Akkorde geben die Richtung vor",
    text: "Grundton, Terz und Quinte sind die Töne, auf denen eine Phrase zur Ruhe kommt.",
  },
  {
    title: "Jeder Ton hat eine Wirkung",
    text: "Manche Töne klingen stabil, andere bauen Spannung auf. Du lernst, beides bewusst einzusetzen.",
  },
  {
    title: "Rhythmus und Pausen formen die Idee",
    text: "Aus wenigen Tönen wird eine Melodie, sobald du entscheidest, wann du spielst und wann du Luft lässt.",
  },
] as const;

export const START_STEPS = [
  {
    number: "01",
    title: "Verstehen",
    text: "Du erkennst, aus welchen Tönen Akkorde und Tonleitern bestehen und wo sie auf dem Griffbrett liegen.",
  },
  {
    number: "02",
    title: "Anwenden",
    text: "Du spielst Zieltöne und kurze Phrasen direkt über eine laufende Akkordfolge.",
  },
  {
    number: "03",
    title: "Entwickeln",
    text: "Du veränderst Motive, beantwortest deine eigenen Phrasen und verbindest sie über die Akkordwechsel.",
  },
  {
    number: "04",
    title: "Frei spielen",
    text: "Du improvisierst über die ganze Folge und triffst deine Entscheidungen selbst.",
  },
] as const;

export const START_TOPICS = [
  {
    title: "Zielton",
    example: "G → F: Lande auf A, der Terz von F",
    text: "Du steuerst beim Akkordwechsel gezielt einen Ton an, der zum neuen Akkord passt.",
  },
  {
    title: "Intervalle und Tonleitern",
    example: "1 · b3 · 4 · 5 · b7",
    text: "Du baust Tonleitern aus Intervallen auf und findest sie von jedem Grundton aus.",
  },
  {
    title: "Phrasierung",
    example: "Frage → Antwort",
    text: "Du gibst deinen Ideen mit Rhythmus, Pausen und Wiederholung eine klare Form.",
  },
  {
    title: "Licks",
    example: "1–2 Takte",
    text: "Du lernst kurze Wendungen, veränderst sie und überträgst sie in andere Lagen.",
  },
  {
    title: "Arpeggios",
    example: "A · C · E",
    text: "Du spielst die Töne eines Akkords nacheinander und hörst so die Harmonie in deiner Melodie.",
  },
  {
    title: "Solos",
    example: "Motiv → Aufbau → Schluss",
    text: "Du verbindest Zieltöne, Licks und Motive zu einem Solo über die ganze Akkordfolge.",
  },
  {
    title: "Akkorde aufpeppen",
    example: "Am → Am7",
    text: "Du gibst bekannten Akkorden mit Add9, Sus und Septimen mehr Farbe.",
  },
] as const;

export const START_PATTERN_POINTS = [
  "Du merkst dir eine Fingerform.",
  "Alle Töne im Muster wirken gleich wichtig.",
  "Außerhalb der Box fehlt die Orientierung.",
] as const;

export const START_UNDERSTAND_POINTS = [
  "Du kennst die Funktion jedes Tons über dem Akkord.",
  "Du siehst, wo Grundton, Terz und Quinte liegen.",
  "Mit Intervallen findest du dich in jeder Lage zurecht.",
] as const;

export const START_FAQ = [
  {
    question: `Für wen ist ${APP_NAME}?`,
    answer: `${APP_NAME} richtet sich an fortgeschrittene Gitarristen, die Akkorde und Songs spielen können und jetzt eigene Melodien und Solos entwickeln möchten. Die Übungen sind nach Level geordnet, sodass auch erfahrene Spieler passende Aufgaben finden.`,
  },
  {
    question: "Brauche ich einen Login?",
    answer:
      "Für die drei Übungen auf dieser Seite brauchst du kein Konto. Für alle weiteren Übungen, Akkordfolgen und Tonarten erstellst du ein Konto mit E-Mail und Passwort. Dein Fortschritt wird dort gespeichert, auch die Übungen, die du vorher hier geschafft hast.",
  },
  {
    question: `Funktioniert ${APP_NAME} mit Westerngitarre und E-Gitarre?`,
    answer: `Ja. In deinem Konto wählst du zwischen Westerngitarre und E-Gitarre. Das Griffbrett reicht dann standardmäßig bis Bund ${GUITAR_TYPES.western.defaultMaxFret} bei der Westerngitarre und bis Bund ${GUITAR_TYPES.electric.defaultMaxFret} bei der E-Gitarre. Im Profil kannst du den höchsten Bund zwischen ${MIN_MAX_FRET} und ${MAX_MAX_FRET} selbst festlegen.`,
  },
  {
    question: "In welchen Tonarten kann ich üben?",
    answer:
      "Hier auf der Startseite übst du in A-Moll. Mit Konto kannst du jede Dur-Akkordfolge in alle zwölf Dur-Tonarten und jede Moll-Akkordfolge in alle zwölf Moll-Tonarten transponieren. Griffbrett und Begleitung passen sich automatisch an.",
  },
  {
    question: "Gibt es Backing Tracks?",
    answer: `Ja. Zu jeder Akkordfolge läuft ein Begleitloop mit Akkorden, auf Wunsch mit Beat und Metronom. Das Tempo stellst du zwischen ${MIN_BPM} und ${MAX_BPM} BPM ein. Im Profil wählst du außerdem Einzähler und Takte pro Akkord.`,
  },
  {
    question: `Kann ich ${APP_NAME} kostenlos testen?`,
    answer: `Ja. Die drei Übungen auf dieser Startseite spielst du kostenlos und ohne Anmeldung, direkt im Browser mit Griffbrett und Begleitloop.`,
  },
] as const;

export const START_FINAL = {
  title: "Hör auf, nur nachzuspielen.",
  accent: "Fang an, selbst Musik zu machen.",
  cta: `${APP_NAME} jetzt ausprobieren`,
} as const;

/** Readable German name of an interval over a chord. */
export function startIntervalName(name: IntervalName): string {
  if (name === "1") return "Grundton";
  return INTERVAL_LABELS[name]
    .replace(/^kl\. /, "kleine ")
    .replace(/^gr\. /, "große ")
    .replace(/^überm\. /, "übermäßige ")
    .replace(/^verm\. /, "verminderte ");
}

/** Interval of a pitch over a chord, named by its spelling (B over F is #4). */
function roleOverChord(key: Key, chord: RealizedSegment["resolved"], pc: number): IntervalName {
  const fallback = functionOverChord(chord.root, chord.quality, pc);
  if (chordFormula(chord.quality).includes(fallback)) return fallback;
  const number = mod(spellPc(pc, key).letter - chord.root.letter, 7) + 1;
  const semitones = mod(pc - notePc(chord.root), 12);
  return (
    INTERVAL_NAMES.find(
      (name) => interval(name).number === number && interval(name).semitones === semitones,
    ) ?? fallback
  );
}

export interface StartChord {
  index: number;
  name: string;
  tones: { note: string; interval: IntervalName }[];
}

/** One entry per distinct chord of the piece, in playing order. */
export function startChords(piece: RealizedPiece): StartChord[] {
  const seen = new Set<string>();
  return piece.segments.flatMap((segment) => {
    const { root, quality, notes } = segment.resolved;
    const name = chordSymbol(root, quality);
    if (seen.has(name)) return [];
    seen.add(name);
    return [
      {
        index: segment.index,
        name,
        tones: notes.map((note) => ({
          note: formatNote(note),
          interval: functionOverChord(root, quality, notePc(note)),
        })),
      },
    ];
  });
}

export interface StartNoteRoles {
  note: string;
  roles: { chord: string; role: string; chordTone: boolean }[];
}

/**
 * Follows one scale note through the progression. Picks the note that belongs to
 * the most chords and still changes its role, so the example shows the contrast.
 */
export function startNoteRoles(piece: RealizedPiece): StartNoteRoles {
  const chords = startChords(piece).flatMap((chord) => {
    const resolved = piece.segments[chord.index]?.resolved;
    return resolved ? [{ name: chord.name, resolved }] : [];
  });
  const scale = scaleNotes(
    piece.key.tonic,
    piece.key.mode === "major" ? "major" : "naturalMinor",
  ).map(notePc);

  const describe = (pc: number): StartNoteRoles => ({
    note: formatNote(spellPc(pc, piece.key)),
    roles: chords.map(({ name, resolved }) => ({
      chord: name,
      role: startIntervalName(roleOverChord(piece.key, resolved, pc)),
      chordTone: resolved.notes.some((note) => mod(notePc(note), 12) === mod(pc, 12)),
    })),
  });

  const score = (entry: StartNoteRoles) =>
    entry.roles.filter((role) => role.chordTone).length * 100 +
    new Set(entry.roles.map((role) => role.role)).size;

  return scale
    .map(describe)
    .reduce((best, entry) => (score(entry) > score(best) ? entry : best), describe(scale[0] ?? 0));
}

export const START_EXAMPLE_FRETS = [5, 6, 7, 8] as const;

/** Markers of one fixed hand position, so switching chords shows changing roles. */
export function startExampleMarkers(
  piece: RealizedPiece,
  index: number,
  labels: LabelMode,
): FretMarker[] {
  const frets: readonly number[] = START_EXAMPLE_FRETS;
  return chordFocus(piece, index, {
    labels,
    naming: "international",
    targetRole: "third",
    fullNeck: true,
  })
    .markers.filter(
      (marker) => frets.includes(marker.fret) && (marker.kind !== "scale" || marker.inScale),
    )
    .map((marker) => {
      const chord = piece.segments[index]?.resolved;
      if (labels !== "intervals" || !chord) return marker;
      return { ...marker, label: roleOverChord(piece.key, chord, mod(marker.midi, 12)) };
    });
}
