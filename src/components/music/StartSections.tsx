import { useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  START_EXAMPLE_FRETS,
  START_FAQ,
  START_FINAL,
  START_PATTERN_POINTS,
  START_PRACTICE_ID,
  START_PRINCIPLES,
  START_QUESTIONS,
  START_STEPS,
  START_TOPICS,
  START_UNDERSTAND_POINTS,
  startChords,
  startExampleMarkers,
  startIntervalName,
  startNoteRoles,
  type StartChord,
} from "@/lib/start-content";
import { cn } from "@/lib/utils";
import { usePageContent } from "@/hooks/use-page-content";
import {
  sectionCards,
  sectionHeadingText,
  sectionListTexts,
  sectionParagraphText,
  sectionTitle,
  type PageDocument,
} from "@/lib/page-content";
import { STRING_COUNT, stringName } from "@/music/guitar/fretboard";
import type { RealizedPiece } from "@/music/guitar/realize";
import type { LabelMode } from "@/music/guitar/tab";

const CARD = "rounded-2xl border border-border bg-card/70 shadow-soft";

/** Jumps to the free trial on this page and moves keyboard focus along. */
export function StartPracticeLink({
  children,
  direction = "down",
}: {
  children: ReactNode;
  direction?: "down" | "up";
}) {
  const reducedMotion = useReducedMotion();
  const Icon = direction === "down" ? ArrowDown : ArrowUp;
  const jump = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(START_PRACTICE_ID);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView?.({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
  };
  return (
    <Button asChild className="h-12 rounded-lg px-5 text-base font-semibold sm:px-6">
      <a href={`#${START_PRACTICE_ID}`} onClick={jump}>
        {children}
        <Icon aria-hidden />
      </a>
    </Button>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary">
      <span aria-hidden className="size-2 rounded-full bg-primary" />
      {children}
    </p>
  );
}

function Heading({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={cn(
        "font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl",
        className,
      )}
    >
      {children}
    </h2>
  );
}

function sectionCopy(doc: PageDocument, id: string, headingFallback: string, textFallback: string) {
  return {
    heading: sectionHeadingText(doc, id, headingFallback),
    text: sectionParagraphText(doc, id, textFallback),
  };
}

function splitStep(title: string, fallbackNumber: string, fallbackTitle: string) {
  const match = /^(\d+)\s+(.*)$/.exec(title.trim());
  return {
    number: match?.[1] ?? fallbackNumber,
    title: match?.[2]?.trim() || fallbackTitle,
  };
}

function splitTopic(text: string, fallbackExample: string, fallbackText: string) {
  const [example, ...rest] = text.split(" — ");
  if (rest.length === 0) return { example: fallbackExample, text: text || fallbackText };
  return {
    example: example?.trim() || fallbackExample,
    text: rest.join(" — ").trim() || fallbackText,
  };
}

/** Explainer sections below the trial exercises. */
export function StartSections({ piece }: { piece: RealizedPiece }) {
  const chords = useMemo(() => startChords(piece), [piece]);
  const example = useMemo(() => startNoteRoles(piece), [piece]);
  const doc = usePageContent("start");
  const problem = sectionCopy(
    doc,
    "problem",
    "Du kannst Songs spielen. Aber was spielst du, wenn du selbst entscheiden musst?",
    "Solange Tabs oder Akkorde vorgeben, was als Nächstes kommt, läuft es. Sobald nur noch die Begleitung läuft, tauchen Fragen auf.",
  );
  const understand = sectionCopy(
    doc,
    "understand",
    "Improvisieren ist kein Zufall.",
    "Freies Spiel folgt Zusammenhängen, die du lernen kannst. Wenn du weißt, warum ein Ton gut klingt, findest du ihn auch in der nächsten Akkordfolge wieder.",
  );
  const steps = sectionCopy(doc, "steps", "In vier Schritten zum freien Spiel", "");
  const topics = sectionCopy(
    doc,
    "topics",
    "Was du lernst",
    "Alle Bausteine, die du für eigene Melodien und Solos brauchst.",
  );
  const neck = sectionCopy(doc, "neck", "Griffbrett verstehen statt Muster verschieben", "");
  const faq = sectionCopy(doc, "faq", "Häufige Fragen", "");
  const finale = sectionCopy(
    doc,
    "final",
    `${START_FINAL.title} ${START_FINAL.accent}`,
    START_FINAL.cta,
  );
  const questions = sectionListTexts(doc, "problem");
  const principles = sectionCards(doc, "understand");
  const stepCards = sectionCards(doc, "steps");
  const topicCards = sectionCards(doc, "topics");
  const patternPoints = sectionListTexts(doc, "neck", 0);
  const understandPoints = sectionListTexts(doc, "neck", 1);
  const faqEntries = sectionCards(doc, "faq");

  return (
    <div className="mt-20 space-y-20 sm:mt-28 sm:space-y-28">
      <section
        aria-labelledby="start-problem-heading"
        className="grid gap-8 lg:grid-cols-[5fr_6fr] lg:gap-14"
      >
        <div>
          <Eyebrow>{sectionTitle(doc, "problem", "Das Problem")}</Eyebrow>
          <Heading id="start-problem-heading">{problem.heading}</Heading>
          <p className="mt-5 max-w-md leading-relaxed text-muted-foreground">{problem.text}</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {(questions.length > 0 ? questions : START_QUESTIONS).map((question) => (
            <li key={question} className={cn(CARD, "flex items-start gap-3 p-4 sm:p-5")}>
              <span
                aria-hidden
                className="flex size-7 shrink-0 items-center justify-center rounded-full border border-primary/50 font-display text-sm font-semibold text-primary"
              >
                ?
              </span>
              <span className="pt-0.5 leading-snug">{question}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="start-understand-heading">
        <Eyebrow>{sectionTitle(doc, "understand", "Verstehen statt auswendig lernen")}</Eyebrow>
        <Heading id="start-understand-heading">{understand.heading}</Heading>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          {understand.text}
        </p>
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <ul className="space-y-4">
            {(principles.length > 0 ? principles : START_PRINCIPLES).map((principle) => (
              <li key={principle.title} className={cn(CARD, "p-5")}>
                <h3 className="text-lg font-semibold">{principle.title}</h3>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{principle.text}</p>
              </li>
            ))}
          </ul>
          <figure className={cn(CARD, "flex flex-col justify-center border-primary/30 p-5 sm:p-7")}>
            <figcaption className="flex items-center gap-4">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary font-display text-2xl font-semibold text-primary-foreground">
                {example.note}
              </span>
              <span>
                <span className="block font-display text-xl font-semibold">
                  Ein Ton, verschiedene Rollen
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  So wirkt der Ton {example.note} über den Akkorden der Folge.
                </span>
              </span>
            </figcaption>
            <ul className="mt-6 divide-y divide-border border-y border-border">
              {example.roles.map((entry) => (
                <li key={entry.chord} className="flex items-center gap-4 py-3">
                  <span className="w-16 shrink-0 font-display text-xl font-semibold">
                    {entry.chord}
                  </span>
                  <span className="min-w-0 flex-1">{entry.role}</span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      entry.chordTone
                        ? "bg-primary/15 text-primary"
                        : "border border-dashed border-muted-foreground/60 text-muted-foreground",
                    )}
                  >
                    {entry.chordTone ? "Akkordton" : "Spannungston"}
                  </span>
                </li>
              ))}
            </ul>
          </figure>
        </div>
      </section>

      <section aria-labelledby="start-steps-heading">
        <Eyebrow>{sectionTitle(doc, "steps", "Dein Weg")}</Eyebrow>
        <Heading id="start-steps-heading">{steps.heading}</Heading>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(stepCards.length > 0
            ? stepCards.map((step, index) => {
                const fallback = START_STEPS[index] ?? START_STEPS[0]!;
                return {
                  ...splitStep(step.title, fallback.number, fallback.title),
                  text: step.text,
                };
              })
            : START_STEPS
          ).map((step, index, list) => (
            <li
              key={step.number}
              className={cn(
                CARD,
                "p-5 sm:p-6",
                index === list.length - 1 && "border-primary/60 bg-accent/50",
              )}
            >
              <span className="font-mono text-2xl font-semibold text-primary">{step.number}</span>
              <h3 className="mt-4 text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="start-topics-heading">
        <div>
          <Eyebrow>{sectionTitle(doc, "topics", "Inhalte")}</Eyebrow>
          <Heading id="start-topics-heading">{topics.heading}</Heading>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            {topics.text}
          </p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(topicCards.length > 0
              ? topicCards.map((topic, index) => {
                  const fallback = START_TOPICS[index] ?? START_TOPICS[0]!;
                  return {
                    title: topic.title,
                    ...splitTopic(topic.text, fallback.example, fallback.text),
                  };
                })
              : START_TOPICS
            ).map((topic) => (
              <li
                key={topic.title}
                className={cn(CARD, "p-5 sm:first:col-span-2 sm:first:border-primary/40")}
              >
                <p className="font-mono text-xs font-medium text-primary">{topic.example}</p>
                <h3 className="mt-3 text-lg leading-snug font-semibold">{topic.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{topic.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="start-neck-heading">
        <Eyebrow>{sectionTitle(doc, "neck", "Orientierung")}</Eyebrow>
        <Heading id="start-neck-heading">{neck.heading}</Heading>
        <div className="mt-8 grid gap-4 lg:grid-cols-[5fr_6fr]">
          <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:content-center">
            <ComparisonCard
              title="Muster verschieben"
              points={patternPoints.length > 0 ? patternPoints : START_PATTERN_POINTS}
            />
            <ComparisonCard
              title="Griffbrett verstehen"
              points={understandPoints.length > 0 ? understandPoints : START_UNDERSTAND_POINTS}
              good
            />
          </div>
          <NeckExample piece={piece} chords={chords} />
        </div>
      </section>

      <section
        aria-labelledby="start-faq-heading"
        className="grid gap-8 lg:grid-cols-[4fr_7fr] lg:gap-14"
      >
        <div>
          <Eyebrow>{sectionTitle(doc, "faq", "FAQ")}</Eyebrow>
          <Heading id="start-faq-heading">{faq.heading}</Heading>
        </div>
        <div className="space-y-3">
          {(faqEntries.length > 0
            ? faqEntries.map((entry) => ({ question: entry.title, answer: entry.text }))
            : START_FAQ
          ).map((entry) => (
            <details key={entry.question} className={cn(CARD, "group open:border-primary/40")}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 font-semibold focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
                {entry.question}
                <ChevronDown
                  aria-hidden
                  className="size-5 shrink-0 text-primary group-open:rotate-180 motion-safe:transition-transform"
                />
              </summary>
              <p className="px-5 pt-1 pb-5 leading-relaxed text-muted-foreground">{entry.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="start-final-heading"
        className="rounded-3xl border border-primary/40 bg-linear-to-b from-accent/80 to-card px-4 py-12 text-center shadow-raised sm:px-10 sm:py-16"
      >
        <Heading id="start-final-heading" className="mx-auto max-w-3xl lg:text-5xl">
          {finale.heading}
        </Heading>
        <div className="mt-8">
          <StartPracticeLink direction="up">{finale.text || START_FINAL.cta}</StartPracticeLink>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Kostenlos und ohne Anmeldung direkt im Browser.
        </p>
      </section>
    </div>
  );
}

function ComparisonCard({
  title,
  points,
  good = false,
}: {
  title: string;
  points: readonly string[];
  good?: boolean;
}) {
  const Icon = good ? Check : Minus;
  return (
    <div className={cn(CARD, "p-5 sm:p-6", good && "border-primary/60 bg-accent/50")}>
      <h3 className={cn("text-xl font-semibold", good ? "text-primary" : "text-muted-foreground")}>
        {title}
      </h3>
      <ul className="mt-4 space-y-3">
        {points.map((point) => (
          <li key={point} className={cn("flex gap-3", !good && "text-muted-foreground")}>
            <Icon
              aria-hidden
              className={cn(
                "mt-1 size-4 shrink-0",
                good ? "text-primary" : "text-muted-foreground",
              )}
            />
            {point}
          </li>
        ))}
      </ul>
    </div>
  );
}

const BOARD = { width: 330, left: 26, top: 22, fret: 75, gap: 38 };
const stringY = (string: number) => BOARD.top + (STRING_COUNT - 1 - string) * BOARD.gap;
const fretX = (fret: number) => BOARD.left + (fret - START_EXAMPLE_FRETS[0] + 0.5) * BOARD.fret;
const STRINGS = Array.from({ length: STRING_COUNT }, (_, string) => string);

const MARKER_STYLE = {
  root: { fill: "fill-primary", text: "fill-primary-foreground", r: 17 },
  tone: { fill: "fill-tone", text: "fill-tone-foreground", r: 16 },
  scale: { fill: "fill-fretboard-edge", text: "fill-muted-foreground", r: 14 },
} as const;

function NeckExample({ piece, chords }: { piece: RealizedPiece; chords: readonly StartChord[] }) {
  const [selected, setSelected] = useState(0);
  const [labels, setLabels] = useState<LabelMode>("intervals");
  const chord = chords[selected] ?? chords[0];
  const index = chord?.index ?? 0;
  const markers = useMemo(() => startExampleMarkers(piece, index, labels), [piece, index, labels]);
  if (!chord) return null;

  const right = BOARD.left + START_EXAMPLE_FRETS.length * BOARD.fret;
  const bottom = stringY(0);
  const summary = chord.tones
    .map((tone) => `${tone.note} (${startIntervalName(tone.interval)})`)
    .join(", ");

  return (
    <div className={cn(CARD, "flex min-w-0 flex-col p-3 sm:p-6")}>
      <h3 className="text-xl font-semibold">Gleiche Lage, neuer Akkord</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        Wechsle den Akkord und sieh, wie sich die Rollen der Töne in derselben Lage ändern.
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Akkord im Beispiel" className="flex flex-wrap gap-2">
          {chords.map((entry, position) => (
            <Toggle
              key={entry.name}
              active={entry.index === chord.index}
              onClick={() => setSelected(position)}
            >
              {entry.name}
            </Toggle>
          ))}
        </div>
        <div role="group" aria-label="Beschriftung im Beispiel" className="flex gap-2">
          <Toggle active={labels === "intervals"} onClick={() => setLabels("intervals")}>
            Intervalle
          </Toggle>
          <Toggle active={labels === "notes"} onClick={() => setLabels("notes")}>
            Töne
          </Toggle>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${BOARD.width} ${bottom + 44}`}
        role="img"
        aria-label={`Griffbrett von Bund 5 bis 8. Akkordtöne von ${chord.name}: ${summary}.`}
        className="mx-auto mt-5 w-full max-w-md"
      >
        <rect
          x={BOARD.left}
          y={BOARD.top - 10}
          width={right - BOARD.left}
          height={bottom - BOARD.top + 20}
          rx={6}
          className="fill-fretboard"
        />
        {Array.from({ length: START_EXAMPLE_FRETS.length + 1 }, (_, line) => (
          <line
            key={line}
            x1={BOARD.left + line * BOARD.fret}
            x2={BOARD.left + line * BOARD.fret}
            y1={BOARD.top - 10}
            y2={bottom + 10}
            className="stroke-fret-wire/50"
            strokeWidth={2}
          />
        ))}
        {STRINGS.map((string) => (
          <g key={string}>
            <line
              x1={BOARD.left}
              x2={right}
              y1={stringY(string)}
              y2={stringY(string)}
              className="stroke-guitar-string/60"
              strokeWidth={0.8 + (STRING_COUNT - 1 - string) * 0.3}
            />
            <text
              x={10}
              y={stringY(string)}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={13}
              className="fill-muted-foreground"
            >
              {stringName(string)}
            </text>
          </g>
        ))}
        {START_EXAMPLE_FRETS.map((fret) => (
          <text
            key={fret}
            x={fretX(fret)}
            y={bottom + 36}
            textAnchor="middle"
            fontSize={13}
            className="fill-muted-foreground"
          >
            {fret}
          </text>
        ))}
        {markers.map((marker) => {
          const style = MARKER_STYLE[marker.kind];
          return (
            <g key={`${marker.string}:${marker.fret}`} data-testid="example-marker">
              <circle
                cx={fretX(marker.fret)}
                cy={stringY(marker.string)}
                r={style.r}
                className={cn(style.fill, marker.kind === "scale" && "stroke-scale-note")}
              />
              <text
                x={fretX(marker.fret)}
                y={stringY(marker.string)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={marker.kind === "scale" ? 13 : 15}
                fontWeight={marker.kind === "scale" ? 500 : 700}
                className={style.text}
              >
                {marker.label}
              </text>
            </g>
          );
        })}
      </svg>

      <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-live="polite">
        {chord.tones.map((tone) => (
          <li
            key={tone.note}
            className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-sm"
          >
            <span
              aria-hidden
              className={cn(
                "size-3 rounded-full",
                tone.interval === "1" ? "bg-primary" : "bg-tone",
              )}
            />
            <span className="font-semibold">{tone.note}</span>
            <span className="text-muted-foreground">
              {tone.interval} · {startIntervalName(tone.interval)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Toggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-10 min-w-11 cursor-pointer rounded-lg border px-3 text-sm font-semibold transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input text-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}
