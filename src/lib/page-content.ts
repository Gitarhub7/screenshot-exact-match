/**
 * Editable page copy. Defaults match the shipped texts; admins can replace them.
 */
import { APP_NAME } from "@/config/app";
import {
  START_FAQ,
  START_FINAL,
  START_HERO,
  START_PATTERN_POINTS,
  START_PRINCIPLES,
  START_QUESTIONS,
  START_STEPS,
  START_TOPICS,
  START_UNDERSTAND_POINTS,
} from "@/lib/start-content";

export const PAGE_IDS = [
  "start",
  "theorie",
  "komposition",
  "dashboard",
  "profil",
  "auth",
  "uebungen",
] as const;

export type PageId = (typeof PAGE_IDS)[number];

export const PAGE_LABELS: Record<PageId, string> = {
  start: "Startseite",
  theorie: "Theorie",
  komposition: "Komposition",
  dashboard: "Dashboard",
  profil: "Profil",
  auth: "Anmeldung",
  uebungen: "Übungen",
};

export const STRUCTURED_PAGES: readonly PageId[] = ["start", "theorie"];

export type FontId = "sans" | "display" | "mono";
export type SizeId = "sm" | "md" | "lg" | "xl";

export interface RichSpan {
  text: string;
  bold?: boolean;
  underline?: boolean;
  font?: FontId;
  size?: SizeId;
}

export type WidgetSource = "engine" | "db";

export type ContentBlock =
  | { id: string; type: "heading"; level: 1 | 2 | 3; spans: RichSpan[] }
  | { id: string; type: "paragraph"; spans: RichSpan[] }
  | { id: string; type: "list"; ordered: boolean; items: RichSpan[][] }
  | { id: string; type: "callout"; title?: string; spans: RichSpan[] }
  | { id: string; type: "music"; symbol: string }
  | { id: string; type: "emoji"; value: string }
  | { id: string; type: "chord"; source: WidgetSource; chord?: string; templateId?: string }
  | { id: string; type: "fretboard"; source: WidgetSource; templateId?: string }
  | {
      id: string;
      type: "tab";
      source: WidgetSource;
      kind?: "progression" | "lick" | "solo";
      templateId?: string;
    };

export interface PageSection {
  id: string;
  title: string;
  blocks: ContentBlock[];
}

export interface PageDocument {
  page: PageId;
  layout: "structured" | "fields";
  fields: Record<string, RichSpan[]>;
  sections: PageSection[];
}

export const MUSIC_SYMBOLS = ["♩", "♪", "♫", "♬", "𝅝", "♭", "♯", "♮", "𝄞", "𝄢"] as const;
export const EMOJI_CHOICES = ["🎸", "🎵", "✨", "👉", "⭐", "✅"] as const;

let blockSeq = 0;
export function newId(prefix = "b"): string {
  blockSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${blockSeq}`;
}

export function plain(text: string): RichSpan[] {
  return [{ text }];
}

export function spanText(spans: readonly RichSpan[] | undefined): string {
  return (spans ?? []).map((span) => span.text).join("");
}

export function heading(text: string, level: 1 | 2 | 3 = 2): ContentBlock {
  return { id: newId("h"), type: "heading", level, spans: plain(text) };
}

export function paragraph(text: string): ContentBlock {
  return { id: newId("p"), type: "paragraph", spans: plain(text) };
}

export function isPageId(value: string): value is PageId {
  return (PAGE_IDS as readonly string[]).includes(value);
}

function section(id: string, title: string, blocks: ContentBlock[]): PageSection {
  return { id, title, blocks };
}

export function defaultPageDocument(page: PageId): PageDocument {
  if (page === "start") {
    return {
      page,
      layout: "structured",
      fields: {
        heroTitle: plain(START_HERO.title),
        heroAccent: plain(START_HERO.accent),
        heroText: plain(START_HERO.text),
        heroCta: plain(START_HERO.cta),
        audience: plain(START_HERO.audience),
      },
      sections: [
        section("problem", "Das Problem", [
          heading(
            "Du kannst Songs spielen. Aber was spielst du, wenn du selbst entscheiden musst?",
          ),
          paragraph(
            "Solange Tabs oder Akkorde vorgeben, was als Nächstes kommt, läuft es. Sobald nur noch die Begleitung läuft, tauchen Fragen auf.",
          ),
          {
            id: newId("l"),
            type: "list",
            ordered: false,
            items: START_QUESTIONS.map((q) => plain(q)),
          },
        ]),
        section("understand", "Verstehen statt auswendig lernen", [
          heading("Improvisieren ist kein Zufall."),
          paragraph(
            "Freies Spiel folgt Zusammenhängen, die du lernen kannst. Wenn du weißt, warum ein Ton gut klingt, findest du ihn auch in der nächsten Akkordfolge wieder.",
          ),
          ...START_PRINCIPLES.flatMap((principle) => [
            heading(principle.title, 3),
            paragraph(principle.text),
          ]),
        ]),
        section("steps", "Dein Weg", [
          heading("In vier Schritten zum freien Spiel"),
          ...START_STEPS.flatMap((step) => [
            heading(`${step.number} ${step.title}`, 3),
            paragraph(step.text),
          ]),
        ]),
        section("topics", "Inhalte", [
          heading("Was du lernst"),
          paragraph("Alle Bausteine, die du für eigene Melodien und Solos brauchst."),
          ...START_TOPICS.flatMap((topic) => [
            heading(topic.title, 3),
            paragraph(`${topic.example} — ${topic.text}`),
          ]),
        ]),
        section("neck", "Orientierung", [
          heading("Griffbrett verstehen statt Muster verschieben"),
          {
            id: newId("l"),
            type: "list",
            ordered: false,
            items: START_PATTERN_POINTS.map((p) => plain(p)),
          },
          {
            id: newId("l"),
            type: "list",
            ordered: false,
            items: START_UNDERSTAND_POINTS.map((p) => plain(p)),
          },
          { id: newId("f"), type: "fretboard", source: "engine" },
        ]),
        section("faq", "FAQ", [
          heading("Häufige Fragen"),
          ...START_FAQ.flatMap((entry) => [heading(entry.question, 3), paragraph(entry.answer)]),
        ]),
        section("final", "Abschluss", [
          heading(`${START_FINAL.title} ${START_FINAL.accent}`),
          paragraph(START_FINAL.cta),
        ]),
      ],
    };
  }

  if (page === "theorie") {
    return {
      page,
      layout: "structured",
      fields: {
        title: plain("Theorie"),
        lead: plain(
          "Vier Lernbereiche, elf Kapitel. Du siehst ohne Notenlesen, welche Töne passen und wo sie auf dem Griffbrett liegen.",
        ),
      },
      sections: [
        section("toene", "Töne, Bünde, 5. Bund", [
          heading("Töne, Bünde, 5. Bund"),
          paragraph(
            "Ein Bund nach oben ist 1 Halbton. Leere Saite, 5. Bund und 12. Bund sind die ersten Anker.",
          ),
        ]),
        section("warp", "Der G–B-Übergang", [
          heading("Der G–B-Übergang"),
          paragraph(
            "G zu B sind 4 Halbtöne. Jede Form über diese Saitengrenze springt um 1 Halbton.",
          ),
        ]),
        section("intervalle", "Intervalle", [
          heading("Intervalle"),
          paragraph(
            "Ein Intervall ist der Abstand vom Grundton. Die Zahl zählt die Stufen, die Halbtöne den Bundweg.",
          ),
        ]),
        section("tonleiter", "Tonleiter bauen", [
          heading("Tonleiter bauen"),
          paragraph(
            "Dur und natürliches Moll entstehen aus einer festen Folge von 2 Halbtönen und 1 Halbton.",
          ),
        ]),
        section("tonart", "A-Moll", [
          heading("A-Moll"),
          paragraph(
            "A-Moll ist das Leitbeispiel: dieselben Töne wie C-Dur, anderer Grundton, dieselben Halbtonschritte vom neuen Start.",
          ),
        ]),
        section("skalen", "Skalen spielen", [
          heading("Skalen spielen"),
          paragraph(
            "Eine Lage ist ein Handbereich von etwa 4 Halbtönen. Die Pentatonik wechselt zwischen Rechteck und Stapel.",
          ),
        ]),
        section("dreiklaenge", "Dreiklänge", [
          heading("Dreiklänge"),
          paragraph(
            "Dur und Moll stapeln zwei Terzen. Ausgang ist der 5. Bund jeder Saite, 5 Halbtöne über der leeren Saite.",
          ),
        ]),
        section("lagen", "Akkorde in allen Lagen", [
          heading("Akkorde in allen Lagen"),
          paragraph(
            "Ein Akkord ist dieselbe Halbtonformel an jeder Stelle, an der der Grundton liegt.",
          ),
        ]),
        section("septimen", "Septakkorde und vermindert", [
          heading("Septakkorde und vermindert"),
          paragraph(
            "Die dritte Terz färbt den Dreiklang. Die Septime liegt 10 oder 11 Halbtöne über dem Grundton.",
          ),
        ]),
        section("variationen", "Akkordvariationen", [
          heading("Akkordvariationen"),
          paragraph(
            "Sus2, Sus4 und Powerchord behalten den Grundton und tauschen die Farbe in Halbtönen.",
          ),
        ]),
        section("licks", "Licks, Solos, Improvisation", [
          heading("Licks, Solos, Improvisation"),
          paragraph(
            "Zuerst Grundton und Dreiklang, dann Pentatonik, zuletzt die volle Leiter und der Zielton.",
          ),
        ]),
        section("modi", "Kirchentonarten", [
          heading("Kirchentonarten"),
          paragraph(
            "Kirchentonarten und melodisch Moll erscheinen, sobald spezielle Modi im Profil eingeschaltet sind.",
          ),
        ]),
      ],
    };
  }

  const fields: Record<PageId, Record<string, string>> = {
    start: {},
    theorie: {},
    komposition: {
      title: "Komposition",
      lead: "Baue eigene Licks, Solos und Akkordgriffe. Tippe Töne, höre die Idee und exportiere den Tab.",
    },
    dashboard: {
      title: "Dashboard",
      lead: "Drei Bereiche mit Übungen von Level 1 bis 10. Theorie erklärt das Griffbrett, Komposition schreibt den Tab.",
    },
    profil: {
      title: "Profil",
      lead: "Gitarrentyp, höchster Bund, Schreibweise, Ziele und Lieblingstonarten gelten für Übungen, Theorie und Komposition.",
    },
    auth: {
      title: "Willkommen zurück",
      lead: "Weiter geht es mit deinen Akkordfolgen.",
      signupTitle: "Konto erstellen",
      signupLead: "Speichere deinen Fortschritt und öffne alle Übungen.",
    },
    uebungen: {
      title: "Übungen",
      lead: `${APP_NAME}: Akkordfolge, Skala und Akkorde an einem Ort.`,
    },
  };

  return {
    page,
    layout: "fields",
    fields: Object.fromEntries(
      Object.entries(fields[page]).map(([key, value]) => [key, plain(value)]),
    ),
    sections: [],
  };
}

/** Previous shipped theory copy. Stored texts that still match these are replaced. */
const PREVIOUS_THEORY_FIELDS: Record<string, string> = {
  title: "Theorie",
  lead: "Basics sitzen. Hier siehst du ohne Notenlesen, welche Töne passen und wo sie liegen.",
};

const PREVIOUS_THEORY_SECTIONS: Record<
  string,
  { title: string; heading: string; paragraph: string }
> = {
  toene: {
    title: "Töne, Bünde, 5. Bund",
    heading: "Töne, Bünde, 5. Bund",
    paragraph: "Ein Bund ist ein Halbton. Leere Saite, 5. Bund und 12. Bund sind die ersten Anker.",
  },
  warp: {
    title: "Der G–B-Übergang",
    heading: "Der G–B-Übergang",
    paragraph: "G zu B, ein Bund extra. Jede Form über diese Saitengrenze springt um einen Bund.",
  },
  intervalle: {
    title: "Intervalle",
    heading: "Intervalle",
    paragraph: "Ein Intervall misst den Abstand vom Grundton. Zahl und Halbtöne gehören zusammen.",
  },
  tonleiter: {
    title: "Tonleiter bauen",
    heading: "Tonleiter bauen",
    paragraph: "Dur und natürliches Moll entstehen aus festen Ganz- und Halbtonschritten.",
  },
  tonart: {
    title: "A-Moll",
    heading: "A-Moll",
    paragraph: "A-Moll ist das Leitbeispiel: dieselben Töne wie C-Dur, anderer Grundton.",
  },
  skalen: {
    title: "Skalen spielen",
    heading: "Skalen spielen",
    paragraph:
      "Eine Lage ist ein Handbereich. Die Pentatonik wechselt zwischen Rechteck und Stapel.",
  },
  dreiklaenge: {
    title: "Dreiklänge",
    heading: "Dreiklänge",
    paragraph: "Dur und Moll stapeln zwei Terzen. Ausgang ist der 5. Bund jeder Saite.",
  },
  lagen: {
    title: "Akkorde in allen Lagen",
    heading: "Akkorde in allen Lagen",
    paragraph: "Ein Akkord ist dieselbe Formel an jeder Stelle, an der der Grundton liegt.",
  },
  septimen: {
    title: "Septakkorde und vermindert",
    heading: "Septakkorde und vermindert",
    paragraph: "Die dritte Terz färbt den Dreiklang. Spezialakkorde bleiben zugeklappt.",
  },
  variationen: {
    title: "Akkordvariationen",
    heading: "Akkordvariationen",
    paragraph: "Sus2, Sus4 und Powerchord behalten den Grundton und tauschen die Farbe.",
  },
  licks: {
    title: "Licks, Solos, Improvisation",
    heading: "Licks, Solos, Improvisation",
    paragraph: "Zuerst Grundton und Dreiklang, dann Pentatonik, zuletzt die volle Leiter.",
  },
  modi: {
    title: "Kirchentonarten",
    heading: "Kirchentonarten",
    paragraph:
      "Kirchentonarten und melodisch Moll erscheinen nur bei speziellen Modi und bleiben zugeklappt.",
  },
};

function shippedText(stored: string, previous: string, next: string): string {
  const value = stored.trim();
  if (!value || value === previous.trim() || value === next.trim()) return next;
  return stored;
}

function sectionParagraph(section: PageSection): string {
  const block = section.blocks.find((entry) => entry.type === "paragraph");
  return block && block.type === "paragraph" ? spanText(block.spans) : "";
}

function sectionHeading(section: PageSection): string {
  const block = section.blocks.find((entry) => entry.type === "heading");
  return block && block.type === "heading" ? spanText(block.spans) : "";
}

function withSectionCopy(
  section: PageSection,
  title: string,
  headingText: string,
  paragraphText: string,
): PageSection {
  const blocks = section.blocks.map((block) => {
    if (block.type === "heading") return { ...block, spans: plain(headingText) };
    if (block.type === "paragraph") return { ...block, spans: plain(paragraphText) };
    return block;
  });
  const hasHeading = blocks.some((block) => block.type === "heading");
  const hasParagraph = blocks.some((block) => block.type === "paragraph");
  return {
    ...section,
    title,
    blocks: [
      ...(hasHeading ? [] : [heading(headingText)]),
      ...(hasParagraph ? [] : [paragraph(paragraphText)]),
      ...blocks,
    ],
  };
}

/** Keep custom admin copy, replace leftover shipped texts, drop obsolete shipped sections. */
export function reconcileTheoryDocument(doc: PageDocument): PageDocument {
  const next = defaultPageDocument("theorie");
  const storedById = new Map(doc.sections.map((section) => [section.id, section]));
  const sections = next.sections.map((fallback) => {
    const stored = storedById.get(fallback.id);
    if (!stored) return fallback;
    const previous = PREVIOUS_THEORY_SECTIONS[fallback.id];
    const nextHeading = sectionHeading(fallback) || fallback.title;
    const nextParagraph = sectionParagraph(fallback);
    const title = shippedText(stored.title, previous?.title ?? fallback.title, fallback.title);
    const headingText = shippedText(
      sectionHeading(stored) || stored.title,
      previous?.heading ?? nextHeading,
      nextHeading,
    );
    const paragraphText = shippedText(
      sectionParagraph(stored),
      previous?.paragraph ?? nextParagraph,
      nextParagraph,
    );
    return withSectionCopy(stored, title, headingText, paragraphText);
  });
  const known = new Set(next.sections.map((section) => section.id));
  const custom = doc.sections.filter(
    (section) => !known.has(section.id) && !(section.id in PREVIOUS_THEORY_SECTIONS),
  );
  const fields = { ...next.fields };
  for (const [key, spans] of Object.entries(doc.fields)) {
    const previous = PREVIOUS_THEORY_FIELDS[key] ?? spanText(next.fields[key]);
    const fallback = spanText(next.fields[key]);
    if (!fallback) {
      fields[key] = spans;
      continue;
    }
    fields[key] = plain(shippedText(spanText(spans), previous, fallback));
  }
  return { ...next, fields, sections: [...sections, ...custom] };
}

export function parsePageDocument(page: PageId, value: unknown): PageDocument {
  const fallback = defaultPageDocument(page);
  if (!value || typeof value !== "object") return fallback;
  const raw = value as Partial<PageDocument>;
  const parsed: PageDocument = {
    page,
    layout: raw.layout === "fields" || raw.layout === "structured" ? raw.layout : fallback.layout,
    fields:
      raw.fields && typeof raw.fields === "object"
        ? { ...fallback.fields, ...raw.fields }
        : fallback.fields,
    sections: Array.isArray(raw.sections) ? raw.sections : fallback.sections,
  };
  return page === "theorie" ? reconcileTheoryDocument(parsed) : parsed;
}

export function cloneSection(section: PageSection): PageSection {
  return {
    ...section,
    id: newId("s"),
    blocks: section.blocks.map((block) => ({ ...block, id: newId(block.type) })),
  };
}

export function fieldText(doc: PageDocument, key: string, fallback = ""): string {
  const text = spanText(doc.fields[key]);
  return text || fallback;
}
