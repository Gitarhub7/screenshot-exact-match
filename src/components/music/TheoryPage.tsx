import { useMemo, useState, type ReactNode } from "react";
import {
  BookOpen,
  ChevronDown,
  GitBranch,
  Guitar,
  Layers,
  Music2,
  Music4,
  Sparkles,
  Target,
  Triangle,
  Waves,
  type LucideIcon,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Chip, CompactSelect, PageHeader, Segmented } from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { useGuitar } from "@/hooks/use-guitar";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";
import {
  AREA_LABEL,
  CHAPTER_EXERCISES,
  LEARNING_PATH,
  THEORY_CHAPTERS,
  type TheoryChapterIcon,
} from "@/lib/theory-curriculum";
import {
  CHURCH_MODE_IDS,
  INTERVAL_SEMITONES,
  SPECIAL_THEORY_SCALE_IDS,
  THEORY_CHORDS,
  THEORY_DEFAULT_MODE,
  THEORY_DEFAULT_PC,
  THEORY_INTERVALS,
  THEORY_SPECIAL_CHORD_IDS,
  TRIAD_START_FRET,
  chordToneList,
  diatonicTriads,
  fifthFretTable,
  firstRootFret,
  formulaMarkers,
  inWindow,
  intervalSemitoneHint,
  intervalMarkers,
  lageWindowAround,
  namedScaleSteps,
  octaveShapeMarkers,
  openAnchorMarkers,
  pentatonicFor,
  practiceHref,
  scaleWindow,
  triadsFromEachString,
  warpFifthMarkers,
  type TheoryChordId,
  type TriadQuality,
} from "@/lib/theory-content";
import {
  INTERVAL_LABELS,
  SCALES,
  formatNote,
  interval,
  keyFromPc,
  notePc,
  transpose,
  type IntervalName,
  type Mode,
  type ScaleId,
} from "@/music/core/theory";
import { stringName } from "@/music/guitar/fretboard";
import { scaleMarkers } from "@/music/guitar/tab";
import type { FretMarker } from "@/music/guitar/tab";

function Points({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

const CHAPTER_ICONS: Record<TheoryChapterIcon, LucideIcon> = {
  tones: Guitar,
  warp: GitBranch,
  intervals: Target,
  scale: Music2,
  key: BookOpen,
  pattern: Layers,
  triad: Triangle,
  chords: Music4,
  seventh: Sparkles,
  variation: Waves,
  lick: Music2,
  modes: BookOpen,
};

function TheoryChapter({
  id,
  index,
  title,
  icon,
  tags,
  open,
  onOpenChange,
  children,
}: {
  id: string;
  index: number;
  title: string;
  icon: TheoryChapterIcon;
  tags: readonly string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const Icon = CHAPTER_ICONS[icon];
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="theory-chapter">
      <div id={id} className="scroll-mt-24">
        <div className="px-3 py-3 sm:px-4">
          <div className="flex items-start justify-between gap-3">
            <h2 className="flex min-w-0 items-center gap-2 text-lg font-semibold">
              <Icon className="size-4 shrink-0 text-primary" aria-hidden />
              {index}. {title}
            </h2>
            <CollapsibleTrigger
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md"
              aria-label={open ? `${title} zuklappen` : `${title} aufklappen`}
            >
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
              />
            </CollapsibleTrigger>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span key={tag} className="theory-tag">
                {tag}
              </span>
            ))}
          </div>
        </div>
        <CollapsibleContent className="border-t border-border px-3 py-3 sm:px-4">
          {open ? children : null}
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="mt-4 rounded-lg border border-border"
    >
      <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-sm font-medium">
        {title}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-border px-3 py-3">
        {open ? children : null}
      </CollapsibleContent>
    </Collapsible>
  );
}

function ExerciseHint({ chapter }: { chapter: keyof typeof CHAPTER_EXERCISES }) {
  const hint = CHAPTER_EXERCISES[chapter];
  return (
    <p className="mt-4 text-sm text-muted-foreground">
      Festigen unter{" "}
      <a
        className="font-medium text-foreground underline-offset-2 hover:underline"
        href={practiceHref(hint.area)}
      >
        {AREA_LABEL[hint.area]}
      </a>
      : {hint.titles.join(" · ")}
    </p>
  );
}

function Board({
  markers,
  low,
  high,
  maxFret,
  naming,
  label,
  legend = "scale",
}: {
  markers: FretMarker[];
  low: number;
  high: number;
  maxFret: number;
  naming: "german" | "international";
  label: string;
  legend?: "scale" | "chord" | "none";
}) {
  return (
    <div className="mt-4">
      <Fretboard
        markers={markers}
        lowFret={low}
        highFret={high}
        maxFret={maxFret}
        naming={naming}
        interactive
        allowWholeLage
        label={label}
      />
      {legend === "scale" && (
        <div className="mt-3">
          <FretboardLegend scaleOnly withTarget={false} withPlayed={false} />
        </div>
      )}
      {legend === "chord" && (
        <div className="mt-3">
          <FretboardLegend withTarget={false} withPlayed={false} withScale={false} />
        </div>
      )}
    </div>
  );
}

function ChordPicker({
  ids,
  value,
  onChange,
}: {
  ids: readonly TheoryChordId[];
  value: TheoryChordId;
  onChange: (id: TheoryChordId) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <Chip key={id} active={value === id} onClick={() => onChange(id)}>
          {THEORY_CHORDS[id].label}
        </Chip>
      ))}
    </div>
  );
}

function ChordReadout({
  chord,
  tonicName,
  tones,
}: {
  chord: TheoryChordId;
  tonicName: string;
  tones: { note: string; interval: IntervalName; label: string }[];
}) {
  return (
    <>
      <p className="mt-3 text-sm">
        {THEORY_CHORDS[chord].label} von {tonicName}: {THEORY_CHORDS[chord].formula.join(" – ")}
      </p>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
        {tones.map((tone) => (
          <li
            key={tone.interval}
            className="rounded-lg border border-border bg-background/60 px-3 py-2 text-sm"
          >
            <span className="font-semibold">{tone.note}</span>
            <span className="mt-0.5 block text-muted-foreground">
              {tone.label} · {tone.interval}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function TheoryPage() {
  const page = usePageContent("theorie");
  const { naming, maxFret, showSpecialModes } = useGuitar();
  const [mode, setMode] = useState<Mode>(THEORY_DEFAULT_MODE);
  const [pc, setPc] = useState(THEORY_DEFAULT_PC);
  const [intervalName, setIntervalName] = useState<IntervalName>("5");
  const [coreChord, setCoreChord] = useState<"maj" | "m">("m");
  const [specialChord, setSpecialChord] = useState<TheoryChordId>("m7");
  const [variation, setVariation] = useState<"sus2" | "sus4" | "power">("sus2");
  const [triadQuality, setTriadQuality] = useState<TriadQuality>("m");
  const [specialTriad, setSpecialTriad] = useState<TriadQuality>("dim");
  const [openMode, setOpenMode] = useState("");
  const [chapterJump, setChapterJump] = useState<(typeof THEORY_CHAPTERS)[number]["id"]>("toene");
  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(THEORY_CHAPTERS.map((chapter) => [chapter.id, true])),
  );
  const chapterOpen = (id: string) => openChapters[id] !== false;
  const setChapterOpen = (id: string, open: boolean) =>
    setOpenChapters((current) => ({ ...current, [id]: open }));
  const key = keyFromPc(pc, mode);
  const scale: ScaleId = mode === "major" ? "major" : "naturalMinor";
  const [low, high] = scaleWindow(maxFret);
  const tonicName = formatNote(key.tonic, naming);
  const steps = namedScaleSteps(key.tonic, scale, naming);
  const pentatonic = pentatonicFor(mode);
  const pentSteps = namedScaleSteps(key.tonic, pentatonic, naming);
  const rootFret = firstRootFret(notePc(key.tonic), maxFret);
  const [lageLow, lageHigh] = lageWindowAround(rootFret, maxFret);
  const anchors = fifthFretTable(naming);
  const chords = diatonicTriads(key, naming);

  const scaleBoard = useMemo(
    () =>
      inWindow(
        scaleMarkers(key, scale, { labels: "intervals", naming, maxFret, position: null }),
        low,
        high,
      ),
    [key, scale, naming, maxFret, low, high],
  );
  const pentBoard = useMemo(
    () =>
      inWindow(
        scaleMarkers(key, pentatonic, { labels: "intervals", naming, maxFret, position: null }),
        lageLow,
        lageHigh,
      ),
    [key, pentatonic, naming, maxFret, lageLow, lageHigh],
  );
  const intervalBoard = useMemo(
    () => inWindow(intervalMarkers(key, intervalName, { naming, maxFret }), low, high),
    [key, intervalName, naming, maxFret, low, high],
  );
  const specialChordBoard = useMemo(
    () =>
      inWindow(
        formulaMarkers(key, THEORY_CHORDS[specialChord].formula, {
          naming,
          maxFret,
          labels: "intervals",
        }),
        low,
        high,
      ),
    [key, specialChord, naming, maxFret, low, high],
  );
  const variationBoard = useMemo(
    () =>
      inWindow(
        formulaMarkers(key, THEORY_CHORDS[variation].formula, {
          naming,
          maxFret,
          labels: "intervals",
        }),
        low,
        high,
      ),
    [key, variation, naming, maxFret, low, high],
  );
  const triads = useMemo(
    () => triadsFromEachString(triadQuality, { naming, maxFret }),
    [triadQuality, naming, maxFret],
  );
  const specialTriads = useMemo(
    () => triadsFromEachString(specialTriad, { naming, maxFret }),
    [specialTriad, naming, maxFret],
  );

  return (
    <div className="min-h-screen overflow-x-hidden pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-8">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] min-w-0 space-y-5 px-4 py-4 sm:px-8 sm:py-8">
        <PageHeader
          title={fieldText(page, "title", "Theorie")}
          lead={fieldText(
            page,
            "lead",
            "Basics sitzen. Hier siehst du ohne Notenlesen, welche Töne passen und wo sie liegen.",
          )}
        />

        <div className="flex min-w-0 flex-wrap items-end gap-2">
          <CompactSelect
            toolbar
            label="Grundton"
            value={pc}
            onChange={setPc}
            options={Array.from({ length: 12 }, (_, value) => ({
              value,
              label: formatNote(keyFromPc(value, mode).tonic, naming),
            }))}
          />
          <Segmented
            variant="switch"
            label="Tongeschlecht"
            value={mode}
            onChange={setMode}
            options={[
              { value: "major", label: "Dur" },
              { value: "minor", label: "Moll" },
            ]}
          />
          <a
            href="/"
            className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            Übungen
          </a>
        </div>

        <div className="flex min-w-0 flex-wrap items-end gap-2">
          <CompactSelect
            toolbar
            label="Kapitel"
            value={chapterJump}
            onChange={(id) => {
              setChapterJump(id);
              setChapterOpen(id, true);
              document.getElementById(id)?.scrollIntoView?.({ block: "start" });
            }}
            options={THEORY_CHAPTERS.filter(
              (chapter) => chapter.id !== "modi" || showSpecialModes,
            ).map((chapter, index) => ({
              value: chapter.id,
              label: `${index + 1}. ${
                chapter.id === "tonart"
                  ? `${tonicName}-${mode === "major" ? "Dur" : "Moll"}`
                  : chapter.title
              }`,
            }))}
          />
          <nav aria-label="Kapitel" className="flex flex-wrap gap-1.5">
            {THEORY_CHAPTERS.filter((chapter) => chapter.id !== "modi" || showSpecialModes).map(
              (chapter, index) => (
                <a
                  key={chapter.id}
                  href={`#${chapter.id}`}
                  className="rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-xs font-medium"
                  onClick={() => {
                    setChapterJump(chapter.id);
                    setChapterOpen(chapter.id, true);
                  }}
                >
                  {index + 1}.{" "}
                  {chapter.id === "tonart"
                    ? `${tonicName}-${mode === "major" ? "Dur" : "Moll"}`
                    : chapter.title}
                </a>
              ),
            )}
          </nav>
        </div>

        <Fold title="Lernweg in acht Schritten">
          <ol className="grid gap-2 sm:grid-cols-2">
            {LEARNING_PATH.map((item, index) => (
              <li
                key={item.step}
                className="rounded-lg border border-border bg-background/60 px-3 py-2 text-sm"
              >
                <span className="font-semibold">
                  {index + 1}. {item.step}
                </span>
                <span className="mt-0.5 block text-muted-foreground">
                  Kapitel {item.chapters} · {item.exercise}
                </span>
              </li>
            ))}
          </ol>
        </Fold>

        <TheoryChapter
          id="toene"
          index={1}
          title="Töne, Bünde, 5. Bund"
          icon="tones"
          tags={THEORY_CHAPTERS[0].tags}
          open={chapterOpen("toene")}
          onOpenChange={(open) => setChapterOpen("toene", open)}
        >
          <div>
            <Points
              items={[
                "Ein Bund nach oben ist ein Halbton, zwei Bünde ein Ganzton.",
                "Zwölf Bünde auf derselben Saite sind eine Oktave.",
                "Leere Saiten: E – A – D – G – B – E.",
                "Drei Anker reichen: leere Saite, 5. Bund, 12. Bund.",
                "Vom 5. Bund klingt fast jede Saite wie die nächste höhere leere Saite.",
                "Ausnahme G-Saite: 5. Bund ist C, B liegt im 4. Bund.",
              ]}
            />
            <p className="mt-2 font-display text-lg font-semibold">
              Ein Anfänger Der Gitarre Braucht Eifer.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[20rem] text-left text-sm">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="py-1 pr-3 font-medium">Saite</th>
                    <th className="py-1 pr-3 font-medium">Leer</th>
                    <th className="py-1 pr-3 font-medium">5. Bund</th>
                    <th className="py-1 font-medium">12. Bund</th>
                  </tr>
                </thead>
                <tbody>
                  {anchors.map((row) => (
                    <tr key={row.string} className="border-t border-border">
                      <td className="py-1.5 pr-3 font-semibold">{row.string}</td>
                      <td className="py-1.5 pr-3">{row.open}</td>
                      <td className="py-1.5 pr-3">{row.fifth}</td>
                      <td className="py-1.5">{row.twelfth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Board
              markers={openAnchorMarkers(naming, maxFret)}
              low={0}
              high={Math.min(maxFret, 12)}
              maxFret={maxFret}
              naming={naming}
              label="Leere Saiten, 5. Bund und 12. Bund"
              legend="none"
            />
            <ExerciseHint chapter="toene" />
            <Fold title="Fortgeschritten: weitere schnelle Wege">
              <ul className="list-disc space-y-1 pl-5 text-sm">
                <li>7. Bund der tiefen E-Saite ist B, derselbe Ton wie die leere B-Saite.</li>
                <li>
                  3. Bund ist der kleine Terzschritt von der leeren Saite, 4. Bund der große
                  Terzschritt.
                </li>
                <li>Ein Ton liegt zwölf Bünde weiter noch einmal.</li>
                <li>
                  Derselbe Ton liegt oft zwei Saiten höher und zwei Bünde Richtung Korpus. Kreuzt
                  die Form die B-Saite, wird daraus zwei Saiten und drei Bünde.
                </li>
              </ul>
            </Fold>
            <Fold title="Profi: Griffbrett festigen">
              <p className="text-sm">
                Finde denselben Ton über Oktavsprünge und baue danach die Pentatonik. Spiele den
                Quintenzirkel auf einer Saite: B E A D G C F. Gehe chromatisch und wechsle dabei die
                Saite, damit jeder Bund einen Namen bekommt.
              </p>
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="warp"
          index={2}
          title="Der G–B-Übergang"
          icon="warp"
          tags={THEORY_CHAPTERS[1].tags}
          open={chapterOpen("warp")}
          onOpenChange={(open) => setChapterOpen("warp", open)}
        >
          <div>
            <Points
              items={[
                "Die meisten Nachbarsaiten liegen fünf Halbtöne auseinander.",
                "G zu B sind nur vier Halbtöne.",
                "Jede Form von G nach B rutscht einen Bund Richtung Korpus.",
                "Prüfstein: A im 5. Bund der tiefen E-Saite, Quinte E im 7. Bund der A-Saite.",
                "Von C im 5. Bund der G-Saite liegt die Quinte G im 8. Bund der B-Saite.",
              ]}
            />
            <p className="mt-2 font-display text-lg font-semibold">G zu B, ein Bund extra.</p>
            <Board
              markers={warpFifthMarkers(naming)}
              low={4}
              high={9}
              maxFret={maxFret}
              naming={naming}
              label="Quinte ohne und mit G–B-Übergang"
              legend="chord"
            />
            <ExerciseHint chapter="warp" />
            <Fold title="Fortgeschritten: Richtung und Oktavform">
              <p className="text-sm">
                Richtung Korpus, also G nach B, rutscht die Form einen Bund Richtung Korpus.
                Richtung Sattel, also B nach G, rutscht sie einen Bund Richtung Sattel. Deshalb
                sieht ein Dur-Griff auf den mittleren Saiten anders aus als derselbe Griff eine
                Saite tiefer, und deshalb verschiebt sich die Oktavform an der B-Saite.
              </p>
            </Fold>
            <Fold title="Profi: Versatz in längeren Mustern">
              <p className="text-sm">
                Der Satz gilt für Intervalle, Dreiklänge, Barré-Formen, Pentatonik-Lagen und drei
                Töne pro Saite. Beim Muster drei Töne pro Saite verschiebt der Übergang von Stufe 4
                nach 7 die Hand um einen Bund. Liegt dieser Übergang auf G–B, kommen Musterversatz
                und G–B-Versatz zusammen.
              </p>
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="intervalle"
          index={3}
          title="Intervalle"
          icon="intervals"
          tags={THEORY_CHAPTERS[2].tags}
          open={chapterOpen("intervalle")}
          onOpenChange={(open) => setChapterOpen("intervalle", open)}
        >
          <div>
            <Points
              items={[
                "Ein Intervall ist der Abstand vom Grundton.",
                "Die Zahl zählt die Buchstaben, das Vorzeichen die Halbtöne.",
                "Auf derselben Saite ist die Bundzahl gleich der Halbtonzahl.",
                "Kleine Terz: 3 Halbtöne. Große Terz: 4 Halbtöne. Quinte: 7 Halbtöne.",
              ]}
            />
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[24rem] text-left text-sm">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="py-1 pr-3 font-medium">Halbtöne</th>
                    <th className="py-1 pr-3 font-medium">Intervall</th>
                    <th className="py-1 font-medium">Zahl</th>
                  </tr>
                </thead>
                <tbody>
                  {INTERVAL_SEMITONES.map((row) => (
                    <tr key={row.name} className="border-t border-border">
                      <td className="py-1.5 pr-3">{row.semitones}</td>
                      <td className="py-1.5 pr-3">{INTERVAL_LABELS[row.name]}</td>
                      <td className="py-1.5">{row.number}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4">
              <CompactSelect
                toolbar
                label="Intervall"
                value={intervalName}
                onChange={setIntervalName}
                options={THEORY_INTERVALS.map((name) => ({
                  value: name,
                  label: `${INTERVAL_LABELS[name]} (${name}) · ${intervalSemitoneHint(name)}`,
                }))}
              />
              <p className="mt-3 text-sm">
                Von {tonicName} ist {INTERVAL_LABELS[intervalName]} der Ton{" "}
                {formatNote(transpose(key.tonic, intervalName), naming)}. Das sind{" "}
                {intervalSemitoneHint(intervalName)} vom Grundton.
              </p>
              <Board
                markers={intervalBoard}
                low={low}
                high={high}
                maxFret={maxFret}
                naming={naming}
                label={`Intervall ${INTERVAL_LABELS[intervalName]} von ${tonicName}`}
                legend="chord"
              />
              <p className="mt-2 text-sm text-muted-foreground">
                Griffbrett: {INTERVAL_LABELS[intervalName]} liegt {interval(intervalName).semitones}{" "}
                Bünde über dem Grundton, wenn beide Töne auf derselben Saite sitzen.
              </p>
            </div>
            <ExerciseHint chapter="intervalle" />
            <Fold title="Fortgeschritten: Intervalle über die Saiten">
              <ul className="list-disc space-y-1 pl-5 text-sm">
                <li>Quarte: gleicher Bund zur nächsten höheren Saite.</li>
                <li>
                  Große Terz: ein Bund Richtung Sattel. Kleine Terz: zwei Bünde Richtung Sattel.
                </li>
                <li>
                  Quinte: zwei Bünde Richtung Korpus. Kleine Septime: drei Bünde Richtung Sattel.
                </li>
                <li>Kreuzt dasselbe Intervall G nach B, kommt ein Bund Richtung Korpus dazu.</li>
              </ul>
            </Fold>
            <Fold title="Profi: Oktavformen und Komplemente">
              <p className="text-sm">
                Zwei Saiten höher und zwei Bünde Richtung Korpus ergeben die Oktave, solange die
                B-Saite nicht in der Form liegt. Liegt die B-Saite darin, sind es drei Bünde. Die
                Rückform zwei Saiten höher und drei Bünde Richtung Sattel bleibt auch über die
                B-Saite gleich. Kleine Terz und große Sexte ergeben zusammen eine Oktave, Quarte und
                Quinte ebenfalls. None ist die Sekunde eine Oktave höher.
              </p>
              <Board
                markers={octaveShapeMarkers(naming)}
                low={4}
                high={9}
                maxFret={maxFret}
                naming={naming}
                label="Oktavformen ohne und mit B-Saite"
                legend="chord"
              />
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="tonleiter"
          index={4}
          title="Tonleiter bauen"
          icon="scale"
          tags={THEORY_CHAPTERS[3].tags}
          open={chapterOpen("tonleiter")}
          onOpenChange={(open) => setChapterOpen("tonleiter", open)}
        >
          <div>
            <Points
              items={[
                "Eine Tonleiter ist eine feste Folge aus Ganz- und Halbtönen.",
                "Die Stufen heißen 1 bis 7. Nach der 7 kommt wieder die 1.",
                "Dur: 1 – 2 – 3 – 4 – 5 – 6 – 7 mit 2 2 1 2 2 2 1.",
                "Natürliches Moll: 1 – 2 – b3 – 4 – 5 – b6 – b7 mit 2 1 2 2 1 2 2.",
                "Dur und Moll nutzen 7 von 12 Tönen.",
                "Halbton-Eselsbrücke Moll: zwischen 2 und 3 sowie zwischen 5 und 6.",
                "Halbton-Eselsbrücke Dur: zwischen 3 und 4 sowie zwischen 7 und 8.",
              ]}
            />
            <p className="mt-3 font-display text-xl font-semibold">{steps.notes.join(" · ")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {tonicName} {SCALES[scale].label}: {steps.formula}
            </p>
            <ol className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
              {steps.steps.map((step) => (
                <li
                  key={`${step.from}-${step.to}`}
                  className="rounded-lg border border-border bg-background/60 px-3 py-2 text-sm"
                >
                  <span className="font-semibold">
                    {step.from} → {step.to}
                  </span>
                  <span className="mt-0.5 block text-muted-foreground">{step.label}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm text-muted-foreground">{steps.pattern}</p>
            <Board
              markers={scaleBoard}
              low={low}
              high={high}
              maxFret={maxFret}
              naming={naming}
              label={`${tonicName} ${SCALES[scale].label} auf dem Griffbrett`}
            />
            <ExerciseHint chapter="tonleiter" />
            <Fold title="Fortgeschritten: vom Grundton aus zählen">
              <p className="text-sm">
                Wer den Grundton kennt, zählt die Formel in Halbtönen ab: 2 = 2, b3 = 3, 3 = 4, 4 =
                5, 5 = 7, b6 = 8, 6 = 9, b7 = 10, 7 = 11. Dieselbe Zählung gilt auf einer Saite und,
                mit dem G–B-Versatz, über die Saiten.
              </p>
            </Fold>
            <Fold title="Spezielle Tonleitern">
              <div className="space-y-4">
                {SPECIAL_THEORY_SCALE_IDS.filter(
                  (id) => id !== "melodicMinor" || showSpecialModes,
                ).map((id) => {
                  const built = namedScaleSteps(key.tonic, id, naming);
                  return (
                    <article key={id}>
                      <h3 className="font-semibold">{SCALES[id].label}</h3>
                      <p className="mt-1 text-sm">
                        {built.formula} · {built.notes.join(" · ")}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{built.pattern}</p>
                    </article>
                  );
                })}
                <p className="text-sm text-muted-foreground">
                  Harmonisch Moll hebt die Septime zum Leitton. Die Pentatonik lässt die
                  Halbtonschritte der vollen Leiter weg. Blues setzt die Blue Note b5 zwischen 4 und
                  5.
                </p>
              </div>
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="tonart"
          index={5}
          title={`${tonicName}-${mode === "major" ? "Dur" : "Moll"}`}
          icon="key"
          tags={THEORY_CHAPTERS[4].tags}
          open={chapterOpen("tonart")}
          onOpenChange={(open) => setChapterOpen("tonart", open)}
        >
          <div>
            <Points
              items={
                mode === "minor"
                  ? [
                      `${tonicName}-Moll ist natürliches Moll.`,
                      "Dieselben Töne wie die Dur-Tonart eine kleine Terz höher.",
                      "Der Grundton wechselt, der Tonvorrat bleibt.",
                    ]
                  : [
                      `${tonicName}-Dur ist die Dur-Leiter.`,
                      "Die parallele Molltonart beginnt eine kleine Terz tiefer.",
                      "Beide nutzen dieselben Töne.",
                    ]
              }
            />
            <p className="mt-3 font-display text-xl font-semibold">{steps.notes.join(" · ")}</p>
            <p className="mt-2 text-sm">
              Stufen:{" "}
              {steps.notes
                .map((note, index) => `${SCALES[scale].formula[index]} ${note}`)
                .join(", ")}
            </p>
            <p className="mt-2 text-sm">
              Pentatonik: {pentSteps.notes.join(" – ")}. {pentSteps.formula}
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[20rem] text-left text-sm">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="py-1 pr-3 font-medium">Stufe</th>
                    <th className="py-1 pr-3 font-medium">Akkord</th>
                    <th className="py-1 font-medium">Töne</th>
                  </tr>
                </thead>
                <tbody>
                  {chords.map((row) => (
                    <tr key={row.roman} className="border-t border-border">
                      <td className="py-1.5 pr-3 font-semibold">{row.roman}</td>
                      <td className="py-1.5 pr-3">{row.chord}</td>
                      <td className="py-1.5">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {mode === "minor" && pc === 9 && (
              <p className="mt-3 text-sm">
                Die Gastfolge Am – F – C – G ist i – VI – III – VII. Jeder dieser Akkorde liegt in
                A-Moll. Ein Solo in A-Moll-Pentatonik trifft viele Töne, die Zielübung trifft den
                Akkordton des gerade klingenden Akkords.
              </p>
            )}
            <Board
              markers={scaleBoard}
              low={low}
              high={high}
              maxFret={maxFret}
              naming={naming}
              label={`${tonicName} ${SCALES[scale].label} als Leitbeispiel`}
            />
            <ExerciseHint chapter="tonart" />
            <Fold title="Fortgeschritten: Lage am 5. Bund">
              <p className="text-sm">
                Auf dem Griffbrett beginnt der sichtbare Weg oft am Bund, auf dem der Grundton der
                tiefen E-Saite liegt. Die erste Moll-Pentatonik-Lage sitzt um diesen Bund. Die Übung
                Moll in einer Lage nutzt bei A-Moll Lage 5.
              </p>
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="skalen"
          index={6}
          title="Skalen spielen"
          icon="pattern"
          tags={THEORY_CHAPTERS[5].tags}
          open={chapterOpen("skalen")}
          onOpenChange={(open) => setChapterOpen("skalen", open)}
        >
          <div>
            <Points
              items={[
                "Eine Lage ist ein Handbereich von etwa vier Bünden.",
                "Der Grundton in der Lage ist der Anker.",
                "Pentatonik wiederholt sich alle fünf Saiten.",
                "Rechteck: zwei Nachbarsaiten, je zwei Töne im Abstand von drei Bünden.",
                "Stapel: drei Nachbarsaiten mit Abständen von zwei Bünden.",
                "Rechteck und Stapel wechseln sich senkrecht und waagerecht ab.",
              ]}
            />
            <p className="mt-2 font-display text-lg font-semibold">{pentSteps.notes.join(" · ")}</p>
            <Board
              markers={pentBoard}
              low={lageLow}
              high={lageHigh}
              maxFret={maxFret}
              naming={naming}
              label={`${tonicName} ${SCALES[pentatonic].label} in einer Lage`}
            />
            <ExerciseHint chapter="skalen" />
            <Fold title="Fortgeschritten: fünf Lagen und die volle Leiter">
              <p className="text-sm">
                Die fünf Lagen entstehen, indem dasselbe Fünf-Saiten-Muster die Saiten
                hinaufwandert. Am G–B-Übergang springt das Muster um einen Bund. Natürliches Moll
                und Dur füllen die Pentatonik-Lücke: in der Moll-Lage kommen 2 und b6 dazu, in der
                Dur-Lage 4 und 7.
              </p>
            </Fold>
            <Fold title="Profi: drei Töne pro Saite und Lage wechseln">
              <p className="text-sm">
                Drei Fingerbilder reichen: 1–2–4, 1–3–4 und 1–3–5. Aufwärts folgen die Startstufen
                7–3–6–2–5–1–4, abwärts 4–1–5–2–6–3–7. Dieselbe Form zwei Bünde höher klingt einen
                Ganzton höher. Ein Motiv eine Quarte höher liegt eine Saite höher, mit G–B-Versatz
                falls nötig.
              </p>
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="dreiklaenge"
          index={7}
          title="Dreiklänge"
          icon="triad"
          tags={THEORY_CHAPTERS[6].tags}
          open={chapterOpen("dreiklaenge")}
          onOpenChange={(open) => setChapterOpen("dreiklaenge", open)}
        >
          <div>
            <Points
              items={[
                "Ein Dreiklang stapelt zwei Terzen über dem Grundton.",
                "Dur ist 1 – 3 – 5, Moll ist 1 – b3 – 5.",
                "Ausgangston A auf Saite E, Bund 5.",
                "Terz und Quinte liegen auf den Nachbarsaiten.",
                "Grundton auf der G-Saite: wieder ein Bund extra.",
              ]}
            />
            <Segmented
              variant="switch"
              label="Dreiklang"
              value={triadQuality === "maj" ? "maj" : "m"}
              onChange={setTriadQuality}
              options={[
                { value: "maj", label: "Dur" },
                { value: "m", label: "Moll" },
              ]}
            />
            <TriadGrid triads={triads} naming={naming} maxFret={maxFret} />
            <ExerciseHint chapter="dreiklaenge" />
            <Fold title="Spezialakkorde: vermindert und übermäßig">
              <p className="text-sm">
                Vermindert stapelt zwei kleine Terzen: 1 – b3 – b5. Übermäßig stapelt zwei große
                Terzen: 1 – 3 – #5.
              </p>
              <div className="mt-3">
                <Segmented
                  variant="switch"
                  label="Spezieller Dreiklang"
                  value={specialTriad === "aug" ? "aug" : "dim"}
                  onChange={setSpecialTriad}
                  options={[
                    { value: "dim", label: "Vermindert" },
                    { value: "aug", label: "Übermäßig" },
                  ]}
                />
              </div>
              <TriadGrid triads={specialTriads} naming={naming} maxFret={maxFret} />
            </Fold>
            <Fold title="Fortgeschritten: Umkehrungen und hohe Saiten">
              <p className="text-sm">
                Grundstellung ist 1 – 3 – 5, erste Umkehrung 3 – 5 – 1, zweite Umkehrung 5 – 1 – 3.
                Geschlossene Lage heißt: die drei Töne liegen so nah wie möglich beieinander. Auf B
                und hoher E fehlt oft die nächste höhere Saite. Der Dreiklang liegt dann auf G, B
                und hoher E.
              </p>
            </Fold>
            <Fold title="Profi: schnelle Änderungen">
              <ul className="list-disc space-y-1 pl-5 text-sm">
                <li>
                  Vom Dur-Dreiklang: Terz einen Bund tiefer wird Moll, Quinte einen Bund höher wird
                  übermäßig.
                </li>
                <li>
                  Grundton einen Bund tiefer ergibt einen großen Septklang in der Nähe, zwei Bünde
                  tiefer Dominantsept.
                </li>
                <li>
                  Vom Moll-Dreiklang: Terz einen Bund höher wird Dur, Quinte einen Bund tiefer wird
                  vermindert.
                </li>
              </ul>
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="lagen"
          index={8}
          title="Akkorde in allen Lagen"
          icon="chords"
          tags={THEORY_CHAPTERS[7].tags}
          open={chapterOpen("lagen")}
          onOpenChange={(open) => setChapterOpen("lagen", open)}
        >
          <div>
            <Points
              items={[
                "Ein Akkord ist dieselbe Formel überall, wo der Grundton liegt.",
                "Die offene Form ist nur eine Lage unter vielen.",
                "Dur und Moll bleiben der Kern.",
                "Wähle den Akkord und sieh die Töne auf dem Griffbrett.",
              ]}
            />
            <ChordPicker
              ids={["maj", "m"]}
              value={coreChord}
              onChange={(id) => setCoreChord(id === "maj" ? "maj" : "m")}
            />
            <ChordReadout
              chord={coreChord}
              tonicName={tonicName}
              tones={chordToneList(key.tonic, coreChord, naming)}
            />
            <Board
              markers={inWindow(
                formulaMarkers(key, THEORY_CHORDS[coreChord].formula, {
                  naming,
                  maxFret,
                  labels: "intervals",
                }),
                low,
                high,
              )}
              low={low}
              high={high}
              maxFret={maxFret}
              naming={naming}
              label={`${THEORY_CHORDS[coreChord].label} von ${tonicName} auf dem Griffbrett`}
              legend="chord"
            />
            <ExerciseHint chapter="lagen" />
            <Fold title="Fortgeschritten: CAGED und Barré">
              <p className="text-sm">
                Die fünf offenen Formen C, A, G, E und D lassen sich den Hals hinaufschieben. Barré
                macht aus der E-Form und der A-Form bewegliche Griffe. F-Dur im 1. Bund ist die
                E-Form. Zwei Bünde höher wird daraus G-Dur, die Form bleibt.
              </p>
            </Fold>
            <Fold title="Profi: drei Saitengruppen und Zielton">
              <p className="text-sm">
                Für jeden Akkord gibt es die tiefe Gruppe E A D, die mittlere A D G und die hohe G B
                E oder D G B. In jeder Gruppe erscheinen Grundstellung und Umkehrungen. Über jedem
                Akkord sind 1, 3 und 5 die stabilen Töne. Die Terz entscheidet Dur oder Moll.
              </p>
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="septimen"
          index={9}
          title="Septakkorde und vermindert"
          icon="seventh"
          tags={THEORY_CHAPTERS[8].tags}
          open={chapterOpen("septimen")}
          onOpenChange={(open) => setChapterOpen("septimen", open)}
        >
          <div>
            <Points
              items={[
                "Ein Septakkord setzt eine dritte Terz auf den Dreiklang.",
                `In ${tonicName}-Moll ist die Septime zugleich b7 der Tonart.`,
                "Guide-Tones sind Terz und Septime.",
                "Sie sagen dem Ohr, welcher Akkord gerade klingt.",
              ]}
            />
            <ExerciseHint chapter="septimen" />
            <Fold title="Spezialakkorde: Septimen und vermindert">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[22rem] text-left text-sm">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="py-1 pr-3 font-medium">Akkord</th>
                      <th className="py-1 pr-3 font-medium">Formel</th>
                      <th className="py-1 font-medium">Farbe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["maj7", "1 – 3 – 5 – 7", "Dur mit großer Septime"],
                      ["m7", "1 – b3 – 5 – b7", "Moll mit kleiner Septime"],
                      ["7", "1 – 3 – 5 – b7", "Dominantsept, Zug nach Hause"],
                      ["Vermindert", "1 – b3 – b5", "Dreiklang ohne Septime"],
                      ["m7b5", "1 – b3 – b5 – b7", "Halbvermindert"],
                    ].map(([name, formula, color]) => (
                      <tr key={name} className="border-t border-border">
                        <td className="py-1.5 pr-3 font-semibold">{name}</td>
                        <td className="py-1.5 pr-3">{formula}</td>
                        <td className="py-1.5">{color}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4">
                <ChordPicker
                  ids={THEORY_SPECIAL_CHORD_IDS.filter((id) => id !== "add9" && id !== "aug")}
                  value={specialChord}
                  onChange={setSpecialChord}
                />
                <ChordReadout
                  chord={specialChord}
                  tonicName={tonicName}
                  tones={chordToneList(key.tonic, specialChord, naming)}
                />
                <Board
                  markers={specialChordBoard}
                  low={low}
                  high={high}
                  maxFret={maxFret}
                  naming={naming}
                  label={`${THEORY_CHORDS[specialChord].label} von ${tonicName} auf dem Griffbrett`}
                  legend="chord"
                />
              </div>
            </Fold>
            <Fold title="Profi: Guide-Tones">
              <p className="text-sm">
                Die Quinte darf fehlen, die Terz selten. Über der Gastfolge reicht oft der Weg vom
                Akkordton zur Septime des nächsten Akkords. Am7 ist A – C – E – G. G7 ist G – B – D
                – F: die kleine Septime F zieht nach E.
              </p>
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="variationen"
          index={10}
          title="Akkordvariationen"
          icon="variation"
          tags={THEORY_CHAPTERS[9].tags}
          open={chapterOpen("variationen")}
          onOpenChange={(open) => setChapterOpen("variationen", open)}
        >
          <div>
            <Points
              items={[
                "Variationen behalten den Grundton und tauschen die Farbe.",
                "Sus2 ist 1 – 2 – 5, Sus4 ist 1 – 4 – 5, Powerchord ist 1 – 5.",
                "Formel behalten, Grundton suchen, Form verschieben.",
                "Am G–B-Übergang den Versatz prüfen.",
              ]}
            />
            <ChordPicker
              ids={["sus2", "sus4", "power"]}
              value={variation}
              onChange={(id) => setVariation(id === "sus4" || id === "power" ? id : "sus2")}
            />
            <ChordReadout
              chord={variation}
              tonicName={tonicName}
              tones={chordToneList(key.tonic, variation, naming)}
            />
            <Board
              markers={variationBoard}
              low={low}
              high={high}
              maxFret={maxFret}
              naming={naming}
              label={`${THEORY_CHORDS[variation].label} von ${tonicName}`}
              legend="chord"
            />
            <ExerciseHint chapter="variationen" />
            <Fold title="Fortgeschritten: Add9">
              <p className="text-sm">
                Add9 ist 1 – 3 – 5 – 9: Dur plus None. Cadd9 legt die None auf C-Dur. Aufpeppen in
                der Übung meint genau diese Farben: aus Am wird Am7, aus C wird Cadd9, aus D wird
                Dsus4.
              </p>
              <ChordReadout
                chord="add9"
                tonicName={tonicName}
                tones={chordToneList(key.tonic, "add9", naming)}
              />
              <Board
                markers={inWindow(
                  formulaMarkers(key, THEORY_CHORDS.add9.formula, {
                    naming,
                    maxFret,
                    labels: "intervals",
                  }),
                  low,
                  high,
                )}
                low={low}
                high={high}
                maxFret={maxFret}
                naming={naming}
                label={`Add9 von ${tonicName}`}
                legend="chord"
              />
            </Fold>
          </div>
        </TheoryChapter>

        <TheoryChapter
          id="licks"
          index={11}
          title="Licks, Solos, Improvisation"
          icon="lick"
          tags={THEORY_CHAPTERS[10].tags}
          open={chapterOpen("licks")}
          onOpenChange={(open) => setChapterOpen("licks", open)}
        >
          <div>
            <Points
              items={[
                "Zuerst der Grundton, dann der Dreiklang 1 – 3 – 5.",
                "Danach die Pentatonik, zuletzt die volle Leiter.",
                "Ein Lick dauert ein bis zwei Takte und endet auf einem Akkordton.",
              ]}
            />
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
              <li>Lage wählen, Grundton finden.</li>
              <li>Drei oder vier Töne festlegen, zuerst aus der Pentatonik.</li>
              <li>Einen Rhythmus festlegen, Pausen eingeschlossen.</li>
              <li>Das Lick auf einem Akkordton enden lassen.</li>
              <li>Dasselbe Lick in der nächsten Lage wiederholen.</li>
            </ol>
            <ExerciseHint chapter="licks" />
            <Fold title="Fortgeschritten: Solo bauen">
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                <li>Die Folge hören, ohne zu spielen.</li>
                <li>
                  Zu jedem Akkord den Zielton festlegen: zuerst Grundton, dann Terz, später Septime.
                </li>
                <li>Zwischen den Zieltönen Pentatonik oder Dreiklangstöne spielen.</li>
                <li>Ein Motiv wiederholen und beim Akkordwechsel nur den Schlusston tauschen.</li>
                <li>Das Solo auf dem Grundton des ersten Akkords schließen.</li>
              </ol>
              <p className="mt-2 text-sm">
                Frage und Antwort: die Frage endet offen, oft auf 5 oder 2. Die Antwort schließt auf
                1 oder 3.
              </p>
            </Fold>
            <Fold title="Profi: Improvisation">
              <p className="text-sm">
                Frei spielen heißt: Puls halten, Tonvorrat halten, Zielton des aktuellen Akkords
                treffen. Die Pentatonik ist der sichere Weg. Der Akkordton ist die Entscheidung.
                Eigene Licks, Solos und Griffe speichert die Komposition. Der Übungstab folgt
                Tonart, Akkordfolge und Lage; Suchübungen behalten den Backingtab, damit die
                Lösung verdeckt bleibt.
              </p>
            </Fold>
          </div>
        </TheoryChapter>

        {showSpecialModes && (
          <TheoryChapter
            id="modi"
            index={12}
            title="Kirchentonarten"
            icon="modes"
            tags={THEORY_CHAPTERS[11].tags}
            open={chapterOpen("modi")}
            onOpenChange={(open) => setChapterOpen("modi", open)}
          >
            <div>
              <Fold title="Kirchentonarten und spezielle Tonleitern">
                <p className="text-sm">
                  Jede Kirchentonart ist die Dur-Leiter, gelesen von einer anderen Stufe. Ionisch
                  ist Dur, Äolisch ist natürliches Moll. Helligkeit, jeweils ein Halbton
                  Unterschied: Lydisch, Ionisch, Mixolydisch, Dorisch, Äolisch, Phrygisch, Lokrisch.
                </p>
                <Accordion
                  type="single"
                  collapsible
                  value={openMode}
                  onValueChange={setOpenMode}
                  className="mt-3"
                >
                  {CHURCH_MODE_IDS.map((id) => {
                    const built = namedScaleSteps(key.tonic, id, naming);
                    const markers = inWindow(
                      scaleMarkers(key, id, {
                        labels: "intervals",
                        naming,
                        maxFret,
                        position: null,
                      }),
                      low,
                      high,
                    );
                    return (
                      <AccordionItem key={id} value={id}>
                        <AccordionTrigger>{SCALES[id].label}</AccordionTrigger>
                        <AccordionContent>
                          <p className="font-semibold">{built.notes.join(" · ")}</p>
                          <p className="mt-1 text-muted-foreground">{built.pattern}</p>
                          <div className="mt-3">
                            <Fretboard
                              markers={markers}
                              lowFret={low}
                              highFret={high}
                              maxFret={maxFret}
                              naming={naming}
                              interactive
                              allowWholeLage
                              label={`${tonicName} ${SCALES[id].label} auf dem Griffbrett`}
                            />
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
                <Fold title="Profi: Fülltöne und Harmonisierung">
                  <p className="text-sm">
                    Sechs Leitern sind Pentatonik plus zwei Fülltöne im Rechteck. Lydisch und
                    Dorisch setzen beide rechts, Mixolydisch und Phrygisch beide links, Ionisch und
                    Äolisch versetzt. Lokrisch hat die verminderte Quinte. Über den Stufen 1, 4 und
                    5 liegt in Dur die große Terz, über 2, 3, 6 und 7 die kleine Terz.
                  </p>
                </Fold>
              </Fold>
              <ExerciseHint chapter="modi" />
            </div>
          </TheoryChapter>
        )}
      </main>
    </div>
  );
}

function TriadGrid({
  triads,
  naming,
  maxFret,
}: {
  triads: ReturnType<typeof triadsFromEachString>;
  naming: "german" | "international";
  maxFret: number;
}) {
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      {triads.map((triad) => {
        const frets = triad.tones.map((tone) => tone.fret);
        const boardLow = Math.max(0, Math.min(...frets) - 1);
        const boardHigh = Math.min(maxFret, Math.max(...frets) + 1);
        return (
          <article
            key={`${triad.string}-${triad.quality}`}
            className="rounded-xl border border-border bg-background/50 p-3"
          >
            <h3 className="font-semibold">
              {triad.chordName} von Saite {triad.stringLabel}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Ausgangston {triad.rootName} auf Saite {triad.stringLabel}, Bund {TRIAD_START_FRET}.{" "}
              {triad.tones
                .map(
                  (tone) =>
                    `${tone.note} (${tone.interval}) Saite ${stringName(tone.string, naming)} Bund ${tone.fret}`,
                )
                .join(" · ")}
            </p>
            <div className="mt-3">
              <Fretboard
                markers={triad.markers}
                lowFret={boardLow}
                highFret={Math.max(boardHigh, boardLow + 3)}
                maxFret={maxFret}
                naming={naming}
                label={`${triad.chordName} Dreiklang von Saite ${triad.stringLabel}`}
              />
            </div>
          </article>
        );
      })}
    </div>
  );
}
