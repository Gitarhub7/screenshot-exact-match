import { useEffect, useMemo, useState, type ReactNode } from "react";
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Chip, CompactSelect, PageHeader, Segmented } from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { RichBlocks } from "@/components/content/RichText";
import { useGuitar } from "@/hooks/use-guitar";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText, spanText, type PageDocument } from "@/lib/page-content";
import {
  AREA_LABEL,
  CHAPTER_EXERCISES,
  THEORY_AREAS,
  THEORY_CHAPTERS,
  theoryChapterIndex,
  visibleTheoryChapters,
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
  formulaHint,
  formulaMarkers,
  inWindow,
  intervalSemitoneHint,
  intervalMarkers,
  labelMarkersInSemitones,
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
    <ul className="theory-explain mt-2 list-disc space-y-1 pl-5 text-sm">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Merksatz({ children }: { children: ReactNode }) {
  return <p className="theory-merksatz">{children}</p>;
}

function AreaHead({ index, title, lead }: { index: number; title: string; lead: string }) {
  return (
    <header className="theory-area-head">
      <p className="theory-area-kicker">Lernbereich {index}</p>
      <h2>{title}</h2>
      <p>{lead}</p>
    </header>
  );
}

function adminChapterTitle(page: PageDocument, id: string, fallback: string) {
  return page.sections.find((section) => section.id === id)?.title.trim() || fallback;
}

function sameHeading(left: string, right: string) {
  return left.trim().toLocaleLowerCase("de") === right.trim().toLocaleLowerCase("de");
}

function ChapterLead({ page, id, title }: { page: PageDocument; id: string; title: string }) {
  const section = page.sections.find((entry) => entry.id === id);
  if (!section) return null;
  const blocks = section.blocks.filter((block) => {
    if (block.type !== "heading") return true;
    const text = spanText(block.spans).trim();
    return !sameHeading(text, title) && !sameHeading(text, section.title);
  });
  if (blocks.length === 0) return null;
  return (
    <div className="theory-explain mb-3">
      <RichBlocks blocks={blocks} />
    </div>
  );
}

function TheoryTable({
  columns,
  rows,
  testId,
}: {
  columns: readonly string[];
  rows: readonly (readonly (string | number)[])[];
  testId?: string;
}) {
  return (
    <div className="theory-table mt-3 overflow-x-auto">
      <table data-testid={testId}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row[0] ?? "row"}-${index}`}>
              {row.map((cell, cellIndex) => (
                <td
                  key={`${cellIndex}-${cell}`}
                  className={cellIndex === 0 ? "font-semibold" : undefined}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const CHAPTER_ICONS: Record<TheoryChapterIcon, LucideIcon> = {
  tones: Guitar,
  warp: GitBranch,
  intervals: Target,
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
  open,
  onOpenChange,
  profi = false,
  children,
}: {
  id: string;
  index: number;
  title: string;
  icon: TheoryChapterIcon;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profi?: boolean;
  children: ReactNode;
}) {
  const Icon = CHAPTER_ICONS[icon];
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="theory-chapter min-w-0">
      <div id={id} className="scroll-mt-24">
        <div className="flex min-w-0 items-start justify-between gap-3 px-3 py-3 sm:px-4">
          <h2 className="flex min-w-0 flex-wrap items-center gap-2 text-lg font-semibold">
            <Icon className="size-4 shrink-0 text-primary" aria-hidden />
            {index}. {title}
            {profi ? (
              <span className="rounded-md border border-border px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                Profi
              </span>
            ) : null}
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
        <CollapsibleContent className="min-w-0 border-t border-border px-3 py-3 sm:px-4">
          {open ? children : null}
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

function Fold({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);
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
    <div className="theory-exercises">
      <p>
        Festigen unter{" "}
        <a
          className="font-medium text-foreground underline-offset-2 hover:underline"
          href={practiceHref(hint.area)}
        >
          {AREA_LABEL[hint.area]}
        </a>
      </p>
      <ul>
        {hint.titles.map((title) => (
          <li key={title}>{title}</li>
        ))}
      </ul>
    </div>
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
    <div className="mt-4 min-w-0 max-w-full">
      <Fretboard
        markers={markers}
        lowFret={low}
        highFret={high}
        maxFret={maxFret}
        naming={naming}
        interactive
        allowWholeLage
        fitWindow={high - low <= 8}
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
        {THEORY_CHORDS[chord].label} von {tonicName}: {formulaHint(THEORY_CHORDS[chord].formula)}
      </p>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
        {tones.map((tone) => (
          <li
            key={tone.interval}
            className="rounded-lg border border-border bg-background/60 px-3 py-2 text-sm"
          >
            <span className="font-semibold">{tone.note}</span>
            <span className="mt-0.5 block text-muted-foreground">
              {tone.label} · {intervalSemitoneHint(tone.interval)}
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

  const rootPc = notePc(key.tonic);
  const scaleBoard = useMemo(
    () =>
      labelMarkersInSemitones(
        inWindow(
          scaleMarkers(key, scale, { labels: "intervals", naming, maxFret, position: null }),
          low,
          high,
        ),
        rootPc,
      ),
    [key, scale, naming, maxFret, low, high, rootPc],
  );
  const pentBoard = useMemo(
    () =>
      labelMarkersInSemitones(
        inWindow(
          scaleMarkers(key, pentatonic, { labels: "intervals", naming, maxFret, position: null }),
          lageLow,
          lageHigh,
        ),
        rootPc,
      ),
    [key, pentatonic, naming, maxFret, lageLow, lageHigh, rootPc],
  );
  const intervalBoard = useMemo(
    () =>
      labelMarkersInSemitones(
        inWindow(intervalMarkers(key, intervalName, { naming, maxFret }), low, high),
        rootPc,
      ),
    [key, intervalName, naming, maxFret, low, high, rootPc],
  );
  const specialChordBoard = useMemo(
    () =>
      labelMarkersInSemitones(
        inWindow(
          formulaMarkers(key, THEORY_CHORDS[specialChord].formula, {
            naming,
            maxFret,
            labels: "intervals",
          }),
          low,
          high,
        ),
        rootPc,
      ),
    [key, specialChord, naming, maxFret, low, high, rootPc],
  );
  const variationBoard = useMemo(
    () =>
      labelMarkersInSemitones(
        inWindow(
          formulaMarkers(key, THEORY_CHORDS[variation].formula, {
            naming,
            maxFret,
            labels: "intervals",
          }),
          low,
          high,
        ),
        rootPc,
      ),
    [key, variation, naming, maxFret, low, high, rootPc],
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
      <main className="mx-auto w-full max-w-[90rem] min-w-0 space-y-5 overflow-x-hidden px-4 py-4 sm:px-8 sm:py-8">
        <PageHeader
          title={fieldText(page, "title", "Theorie")}
          lead={fieldText(
            page,
            "lead",
            "Vier Lernbereiche, zehn Kapitel. Du siehst ohne Notenlesen, welche Töne passen und wo sie auf dem Griffbrett liegen.",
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
            options={visibleTheoryChapters(showSpecialModes).map((chapter, index) => ({
              value: chapter.id,
              label: `${index + 1}. ${
                chapter.id === "tonart"
                  ? `${tonicName}-${mode === "major" ? "Dur" : "Moll"}`
                  : adminChapterTitle(page, chapter.id, chapter.title)
              }`,
            }))}
          />
        </div>

        <nav className="theory-area-nav" aria-label="Lernbereiche">
          {THEORY_AREAS.map((area, index) => (
            <a
              key={area.id}
              href={`#bereich-${area.id}`}
              className="inline-flex min-h-9 items-center rounded-lg border border-border bg-secondary px-2.5 text-sm font-medium"
            >
              {index + 1}.{" "}
              {fieldText(page, `area${area.id[0]!.toUpperCase()}${area.id.slice(1)}`, area.title)}
            </a>
          ))}
        </nav>

        <section id="bereich-griffbrett" className="theory-area">
          <AreaHead
            index={1}
            title={fieldText(page, "areaGriffbrett", THEORY_AREAS[0].title)}
            lead={fieldText(page, "areaGriffbrettLead", THEORY_AREAS[0].lead)}
          />
          <TheoryChapter
            id="toene"
            index={theoryChapterIndex("toene", showSpecialModes)}
            title={adminChapterTitle(page, "toene", "Töne, Bünde, 5. Bund")}
            icon="tones"
            open={chapterOpen("toene")}
            onOpenChange={(open) => setChapterOpen("toene", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="toene"
                title={adminChapterTitle(page, "toene", "Töne, Bünde, 5. Bund")}
              />
              <Points
                items={[
                  "Ein Bund nach oben ist 1 Halbton, zwei Bünde sind 2 Halbtöne.",
                  "Zwölf Bünde auf derselben Saite sind 12 Halbtöne, eine Oktave.",
                  "Leere Saiten: E – A – D – G – B – E.",
                  "Drei Anker reichen: leere Saite, 5. Bund, 12. Bund.",
                  "Vom 5. Bund, also 5 Halbtöne höher, klingt fast jede Saite wie die nächste höhere leere Saite.",
                  "Ausnahme G-Saite: 5. Bund ist C, 5 Halbtöne. B liegt im 4. Bund, 4 Halbtöne.",
                ]}
              />
              <Merksatz>Ein Anfänger Der Gitarre Braucht Eifer.</Merksatz>
              <TheoryTable
                columns={["Saite", "Offene Saite", "5. Bund, 5 Halbtöne", "12. Bund, 12 Halbtöne"]}
                rows={anchors.map((row) => [row.string, row.open, row.fifth, row.twelfth])}
              />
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
                  <li>
                    7. Bund der tiefen E-Saite ist B, 7 Halbtöne, derselbe Ton wie die leere
                    B-Saite.
                  </li>
                  <li>
                    3. Bund ist die kleine Terz, 3 Halbtöne von der leeren Saite. 4. Bund ist die
                    große Terz, 4 Halbtöne.
                  </li>
                  <li>Ein Ton liegt zwölf Bünde weiter noch einmal, das sind 12 Halbtöne.</li>
                  <li>
                    Derselbe Ton liegt oft zwei Saiten höher und zwei Bünde Richtung Korpus,
                    zusammen 12 Halbtöne. Kreuzt die Form die B-Saite, wird daraus zwei Saiten und
                    drei Bünde, weiter 12 Halbtöne.
                  </li>
                </ul>
              </Fold>
              <Fold title="Profi: Griffbrett festigen">
                <p className="text-sm">
                  Finde denselben Ton über Oktavsprünge von 12 Halbtönen und baue danach die
                  Pentatonik. Spiele den Quintenzirkel auf einer Saite: B E A D G C F, jeweils 7
                  Halbtöne weiter. Gehe chromatisch in 1-Halbton-Schritten und wechsle dabei die
                  Saite, damit jeder Bund einen Namen bekommt.
                </p>
              </Fold>
            </div>
          </TheoryChapter>

          <TheoryChapter
            id="warp"
            index={theoryChapterIndex("warp", showSpecialModes)}
            title={adminChapterTitle(page, "warp", "Der G–B-Übergang")}
            icon="warp"
            open={chapterOpen("warp")}
            onOpenChange={(open) => setChapterOpen("warp", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="warp"
                title={adminChapterTitle(page, "warp", "Der G–B-Übergang")}
              />
              <Points
                items={[
                  "Die meisten Nachbarsaiten liegen 5 Halbtöne auseinander.",
                  "G zu B sind nur 4 Halbtöne.",
                  "Jede Form von G nach B rutscht einen Bund Richtung Korpus, also 1 Halbton extra.",
                  "Prüfstein: A im 5. Bund der tiefen E-Saite, Quinte E 7 Halbtöne höher im 7. Bund der A-Saite.",
                  "Von C im 5. Bund der G-Saite liegt die Quinte G 7 Halbtöne höher im 8. Bund der B-Saite.",
                ]}
              />
              <Merksatz>G zu B, ein Bund extra, 1 Halbton.</Merksatz>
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
                  Richtung Korpus, also G nach B, rutscht die Form einen Bund Richtung Korpus, 1
                  Halbton. Richtung Sattel, also B nach G, rutscht sie einen Bund Richtung Sattel,
                  ebenfalls 1 Halbton. Deshalb sieht ein Dur-Griff auf den mittleren Saiten anders
                  aus als derselbe Griff eine Saite tiefer, und deshalb verschiebt sich die
                  Oktavform an der B-Saite.
                </p>
              </Fold>
              <Fold title="Profi: Versatz in längeren Mustern">
                <p className="text-sm">
                  Der Satz gilt für Intervalle, Dreiklänge, Barré-Formen, Pentatonik-Lagen und drei
                  Töne pro Saite. Beim Muster drei Töne pro Saite verschiebt der Übergang von Stufe
                  4 nach 7 die Hand um einen Bund, 1 Halbton. Liegt dieser Übergang auf G–B, kommen
                  Musterversatz und G–B-Versatz zusammen, zusammen 2 Halbtöne.
                </p>
              </Fold>
            </div>
          </TheoryChapter>

          <TheoryChapter
            id="intervalle"
            index={theoryChapterIndex("intervalle", showSpecialModes)}
            title={adminChapterTitle(page, "intervalle", "Intervalle")}
            icon="intervals"
            open={chapterOpen("intervalle")}
            onOpenChange={(open) => setChapterOpen("intervalle", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="intervalle"
                title={adminChapterTitle(page, "intervalle", "Intervalle")}
              />
              <Points
                items={[
                  "Ein Intervall ist der Abstand vom Grundton, gezählt in Halbtönen.",
                  "Die Zahl zählt die Buchstaben, das Vorzeichen die Halbtöne.",
                  "Auf derselben Saite ist die Bundzahl gleich der Halbtonzahl.",
                  "Kleine Terz: 3 Halbtöne. Große Terz: 4 Halbtöne. Quinte: 7 Halbtöne.",
                  "6 Halbtöne haben zwei Namen: übermäßige Quarte und verminderte Quinte.",
                ]}
              />
              <TheoryTable
                testId="interval-table"
                columns={["Halbtöne", "Intervall", "Zahl"]}
                rows={INTERVAL_SEMITONES.map((row) => [
                  row.semitones,
                  INTERVAL_LABELS[row.name],
                  row.number,
                ])}
              />
              <div className="mt-4">
                <CompactSelect
                  toolbar
                  label="Intervall"
                  value={intervalName}
                  onChange={setIntervalName}
                  options={THEORY_INTERVALS.map((name) => ({
                    value: name,
                    label: `${INTERVAL_LABELS[name]} · ${intervalSemitoneHint(name)}`,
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
                  Griffbrett: {INTERVAL_LABELS[intervalName]} liegt{" "}
                  {intervalSemitoneHint(intervalName)} über dem Grundton. Die Zahl auf dem
                  Griffbrett ist dieser Abstand in Halbtönen.
                </p>
              </div>
              <ExerciseHint chapter="intervalle" />
              <Fold title="Fortgeschritten: Intervalle über die Saiten">
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  <li>Quarte: gleicher Bund zur nächsten höheren Saite, 5 Halbtöne.</li>
                  <li>
                    Große Terz: ein Bund Richtung Sattel, 4 Halbtöne. Kleine Terz: zwei Bünde
                    Richtung Sattel, 3 Halbtöne.
                  </li>
                  <li>
                    Quinte: zwei Bünde Richtung Korpus, 7 Halbtöne. Kleine Septime: drei Bünde
                    Richtung Sattel, 10 Halbtöne.
                  </li>
                  <li>
                    Kreuzt dasselbe Intervall G nach B, kommt ein Bund Richtung Korpus dazu, 1
                    Halbton.
                  </li>
                </ul>
              </Fold>
              <Fold title="Profi: Oktavformen und Komplemente">
                <p className="text-sm">
                  Zwei Saiten höher und zwei Bünde Richtung Korpus ergeben die Oktave, 12 Halbtöne,
                  solange die B-Saite nicht in der Form liegt. Liegt die B-Saite darin, sind es drei
                  Bünde, weiter 12 Halbtöne. Die Rückform zwei Saiten höher und drei Bünde Richtung
                  Sattel bleibt auch über die B-Saite gleich, ebenfalls 12 Halbtöne. Kleine Terz, 3
                  Halbtöne, und große Sexte, 9 Halbtöne, ergeben zusammen eine Oktave. Quarte, 5
                  Halbtöne, und Quinte, 7 Halbtöne, ebenfalls. None ist die Sekunde eine Oktave
                  höher, 14 Halbtöne.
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
        </section>

        <section id="bereich-tonleiter" className="theory-area">
          <AreaHead
            index={2}
            title={fieldText(page, "areaTonleiter", THEORY_AREAS[1].title)}
            lead={fieldText(page, "areaTonleiterLead", THEORY_AREAS[1].lead)}
          />
          <div id="tonleiter" className="scroll-mt-24">
            <div>
              <h3 className="text-base font-semibold">
                {adminChapterTitle(page, "tonleiter", "Tonleiter bauen")}
              </h3>
              <ChapterLead
                page={page}
                id="tonleiter"
                title={adminChapterTitle(page, "tonleiter", "Tonleiter bauen")}
              />
              <Points
                items={[
                  "Eine Tonleiter ist eine feste Folge aus 2 Halbtönen und 1 Halbton.",
                  "Die Stufen heißen 1 bis 7. Nach der 7 kommt wieder die 1, 12 Halbtöne höher.",
                  `Dur: ${formulaHint(SCALES.major.formula)}, Schritte 2 2 1 2 2 2 1.`,
                  `Natürliches Moll: ${formulaHint(SCALES.naturalMinor.formula)}, Schritte 2 1 2 2 1 2 2.`,
                  "Dur und Moll nutzen 7 von 12 Tönen.",
                  "Halbton-Eselsbrücke Moll: 1 Halbton zwischen 2 und 3 sowie zwischen 5 und 6.",
                  "Halbton-Eselsbrücke Dur: 1 Halbton zwischen 3 und 4 sowie zwischen 7 und 8.",
                ]}
              />
              <Merksatz>{steps.notes.join(" · ")}</Merksatz>
              <p className="mt-1 text-sm text-muted-foreground">
                {tonicName} {SCALES[scale].label}: {formulaHint(SCALES[scale].formula)}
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
                  Wer den Grundton kennt, zählt die Formel in Halbtönen ab: 2 Halbtöne, 3 Halbtöne,
                  4 Halbtöne, 5 Halbtöne, 7 Halbtöne, 8 Halbtöne, 9 Halbtöne, 10 Halbtöne, 11
                  Halbtöne. Dieselbe Zählung gilt auf einer Saite und, mit dem G–B-Versatz von 1
                  Halbton, über die Saiten.
                </p>
              </Fold>
              <Fold
                title="Spezielle Tonleitern"
                defaultOpen={showSpecialModes}
                key={`scales-${showSpecialModes}`}
              >
                <div className="space-y-4">
                  {SPECIAL_THEORY_SCALE_IDS.filter(
                    (id) => id !== "melodicMinor" || showSpecialModes,
                  ).map((id) => {
                    const built = namedScaleSteps(key.tonic, id, naming);
                    return (
                      <article key={id}>
                        <h3 className="font-semibold">{SCALES[id].label}</h3>
                        <p className="mt-1 text-sm">
                          {formulaHint(SCALES[id].formula)} · {built.notes.join(" · ")}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">{built.pattern}</p>
                      </article>
                    );
                  })}
                  <p className="text-sm text-muted-foreground">
                    Harmonisch Moll hebt die Septime zum Leitton, 11 Halbtöne.{" "}
                    {mode === "minor"
                      ? "Die Moll-Pentatonik lässt die Töne bei 2 und 8 Halbtönen der vollen Leiter weg."
                      : "Die Dur-Pentatonik lässt die Töne bei 5 und 11 Halbtönen der vollen Leiter weg."}{" "}
                    Deshalb bleibt in der Pentatonik kein Schritt von 1 Halbton. Blues setzt die
                    verminderte Quinte, 6 Halbtöne, zwischen Quarte und Quinte.
                  </p>
                </div>
              </Fold>
            </div>
          </div>

          <TheoryChapter
            id="tonart"
            index={theoryChapterIndex("tonart", showSpecialModes)}
            title={
              adminChapterTitle(page, "tonart", "A-Moll") === "A-Moll"
                ? `${tonicName}-${mode === "major" ? "Dur" : "Moll"}`
                : adminChapterTitle(page, "tonart", "A-Moll")
            }
            icon="key"
            open={chapterOpen("tonart")}
            onOpenChange={(open) => setChapterOpen("tonart", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="tonart"
                title={
                  adminChapterTitle(page, "tonart", "A-Moll") === "A-Moll"
                    ? `${tonicName}-${mode === "major" ? "Dur" : "Moll"}`
                    : adminChapterTitle(page, "tonart", "A-Moll")
                }
              />
              <Points
                items={
                  mode === "minor"
                    ? [
                        `${tonicName}-Moll ist natürliches Moll.`,
                        "Dieselben Töne wie die Dur-Tonart 3 Halbtöne höher.",
                        "Der Grundton wechselt, der Tonvorrat bleibt.",
                      ]
                    : [
                        `${tonicName}-Dur ist die Dur-Leiter.`,
                        "Die parallele Molltonart beginnt 3 Halbtöne tiefer.",
                        "Beide nutzen dieselben Töne.",
                      ]
                }
              />
              <Merksatz>{steps.notes.join(" · ")}</Merksatz>
              <p className="mt-2 text-sm">
                Stufen:{" "}
                {steps.notes
                  .map(
                    (note, index) =>
                      `${note} ${intervalSemitoneHint(SCALES[scale].formula[index]!)}`,
                  )
                  .join(", ")}
              </p>
              <p className="mt-2 text-sm">
                Pentatonik: {pentSteps.notes.join(" – ")}. {formulaHint(SCALES[pentatonic].formula)}
              </p>
              <TheoryTable
                columns={["Stufe", "Akkord", "Töne"]}
                rows={chords.map((row) => [row.roman, row.chord, row.notes])}
              />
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
                  tiefen E-Saite liegt. Bei A ist das der 5. Bund, 5 Halbtöne über der leeren Saite.
                  Die erste Moll-Pentatonik-Lage sitzt um diesen Bund. Die Übung Moll in einer Lage
                  nutzt bei A-Moll Lage 5.
                </p>
              </Fold>
            </div>
          </TheoryChapter>

          <TheoryChapter
            id="skalen"
            index={theoryChapterIndex("skalen", showSpecialModes)}
            title={adminChapterTitle(page, "skalen", "Skalen spielen")}
            icon="pattern"
            open={chapterOpen("skalen")}
            onOpenChange={(open) => setChapterOpen("skalen", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="skalen"
                title={adminChapterTitle(page, "skalen", "Skalen spielen")}
              />
              <Points
                items={[
                  "Eine Lage ist ein Handbereich von etwa vier Bünden, auf derselben Saite 4 Halbtöne.",
                  "Der Grundton in der Lage ist der Anker.",
                  "Pentatonik wiederholt sich alle fünf Saiten.",
                  "Rechteck: zwei Nachbarsaiten, je zwei Töne im Abstand von drei Bünden, 3 Halbtöne.",
                  "Stapel: drei Nachbarsaiten mit Abständen von zwei Bünden, 2 Halbtöne.",
                  "Rechteck und Stapel wechseln sich senkrecht und waagerecht ab.",
                ]}
              />
              <Merksatz>{pentSteps.notes.join(" · ")}</Merksatz>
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
                  hinaufwandert. Am G–B-Übergang springt das Muster um einen Bund, 1 Halbton.
                  Natürliches Moll und Dur füllen die Pentatonik-Lücke: in der Moll-Lage kommen 2
                  Halbtöne und 8 Halbtöne dazu, in der Dur-Lage 5 Halbtöne und 11 Halbtöne.
                </p>
              </Fold>
              <Fold title="Profi: drei Töne pro Saite und Lage wechseln">
                <p className="text-sm">
                  Drei Fingerbilder reichen: 1–2–4 mit 1 dann 2 Halbtönen, 1–3–4 mit 2 dann 1
                  Halbton und 1–3–5 mit 2 dann 2 Halbtönen. Aufwärts folgen die Startstufen
                  7–3–6–2–5–1–4, abwärts 4–1–5–2–6–3–7. Dieselbe Form zwei Bünde höher klingt 2
                  Halbtöne höher. Ein Motiv eine Quarte höher, 5 Halbtöne, liegt eine Saite höher,
                  mit G–B-Versatz von 1 Halbton falls nötig.
                </p>
              </Fold>
            </div>
          </TheoryChapter>
        </section>

        <section id="bereich-akkorde" className="theory-area">
          <AreaHead
            index={3}
            title={fieldText(page, "areaAkkorde", THEORY_AREAS[2].title)}
            lead={fieldText(page, "areaAkkordeLead", THEORY_AREAS[2].lead)}
          />
          <TheoryChapter
            id="dreiklaenge"
            index={theoryChapterIndex("dreiklaenge", showSpecialModes)}
            title={adminChapterTitle(page, "dreiklaenge", "Dreiklänge")}
            icon="triad"
            open={chapterOpen("dreiklaenge")}
            onOpenChange={(open) => setChapterOpen("dreiklaenge", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="dreiklaenge"
                title={adminChapterTitle(page, "dreiklaenge", "Dreiklänge")}
              />
              <Points
                items={[
                  "Ein Dreiklang stapelt zwei Terzen über dem Grundton.",
                  "Dur: 0 – 4 – 7 Halbtöne. Moll: 0 – 3 – 7 Halbtöne.",
                  "Ausgangston A auf Saite E, Bund 5.",
                  "Terz und Quinte liegen auf den Nachbarsaiten.",
                  "Grundton auf der G-Saite: ein Bund extra.",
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
              <Fold
                title="Spezialakkorde: vermindert und übermäßig"
                defaultOpen={showSpecialModes}
                key={`triad-special-${showSpecialModes}`}
              >
                <p className="text-sm">
                  Vermindert stapelt zwei kleine Terzen: 0 – 3 – 6 Halbtöne. Übermäßig stapelt zwei
                  große Terzen: 0 – 4 – 8 Halbtöne.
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
                  Grundstellung ist 0 – 4 – 7 Halbtöne in Dur und 0 – 3 – 7 Halbtöne in Moll. Erste
                  Umkehrung legt die Terz nach unten, zweite Umkehrung die Quinte. Geschlossene Lage
                  heißt: die drei Töne liegen so nah wie möglich beieinander. Auf B und hoher E
                  fehlt oft die nächste höhere Saite. Der Dreiklang liegt dann auf G, B und hoher E.
                </p>
              </Fold>
              <Fold title="Profi: schnelle Änderungen">
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  <li>
                    Vom Dur-Dreiklang: Terz einen Bund tiefer, 1 Halbton, wird Moll. Quinte einen
                    Bund höher, 1 Halbton, wird übermäßig.
                  </li>
                  <li>
                    Grundton einen Bund tiefer, 1 Halbton, ergibt einen großen Septklang in der
                    Nähe. Zwei Bünde tiefer, 2 Halbtöne, ergeben Dominantsept.
                  </li>
                  <li>
                    Vom Moll-Dreiklang: Terz einen Bund höher, 1 Halbton, wird Dur. Quinte einen
                    Bund tiefer, 1 Halbton, wird vermindert.
                  </li>
                </ul>
              </Fold>
            </div>
          </TheoryChapter>

          <TheoryChapter
            id="lagen"
            index={theoryChapterIndex("lagen", showSpecialModes)}
            title={adminChapterTitle(page, "lagen", "Akkorde in allen Lagen")}
            icon="chords"
            open={chapterOpen("lagen")}
            onOpenChange={(open) => setChapterOpen("lagen", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="lagen"
                title={adminChapterTitle(page, "lagen", "Akkorde in allen Lagen")}
              />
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
                markers={labelMarkersInSemitones(
                  inWindow(
                    formulaMarkers(key, THEORY_CHORDS[coreChord].formula, {
                      naming,
                      maxFret,
                      labels: "intervals",
                    }),
                    low,
                    high,
                  ),
                  rootPc,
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
                  Die fünf offenen Formen C, A, G, E und D lassen sich den Hals hinaufschieben.
                  Barré macht aus der E-Form und der A-Form bewegliche Griffe. F-Dur im 1. Bund ist
                  die E-Form. Zwei Bünde höher, 2 Halbtöne, wird daraus G-Dur, die Form bleibt.
                </p>
              </Fold>
              <Fold title="Profi: drei Saitengruppen und Zielton">
                <p className="text-sm">
                  Für jeden Akkord gibt es die tiefe Gruppe E A D, die mittlere A D G und die hohe G
                  B E oder D G B. In jeder Gruppe erscheinen Grundstellung und Umkehrungen. Über
                  jedem Akkord sind Grundton, Terz und Quinte die stabilen Töne, 0, 3 oder 4 und 7
                  Halbtöne. Die Terz entscheidet Dur oder Moll.
                </p>
              </Fold>
            </div>
          </TheoryChapter>

          <TheoryChapter
            id="septimen"
            index={theoryChapterIndex("septimen", showSpecialModes)}
            title={adminChapterTitle(page, "septimen", "Septakkorde und vermindert")}
            icon="seventh"
            open={chapterOpen("septimen")}
            onOpenChange={(open) => setChapterOpen("septimen", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="septimen"
                title={adminChapterTitle(page, "septimen", "Septakkorde und vermindert")}
              />
              <Points
                items={[
                  "Ein Septakkord setzt eine dritte Terz auf den Dreiklang, 3 oder 4 Halbtöne.",
                  mode === "minor"
                    ? `In ${tonicName}-Moll liegt die Septime der Tonart 10 Halbtöne über dem Grundton.`
                    : `In ${tonicName}-Dur liegt die Septime der Tonart 11 Halbtöne über dem Grundton. Die Dominantsept nutzt die kleine Septime, 10 Halbtöne.`,
                  "Guide-Tones sind Terz und Septime.",
                  "Sie sagen dem Ohr, welcher Akkord gerade klingt.",
                ]}
              />
              <ExerciseHint chapter="septimen" />
              <Fold
                title="Spezialakkorde: Septimen und vermindert"
                defaultOpen={showSpecialModes}
                key={`seventh-special-${showSpecialModes}`}
              >
                <TheoryTable
                  columns={["Akkord", "Formel", "Farbe"]}
                  rows={[
                    [
                      "maj7",
                      formulaHint(THEORY_CHORDS.maj7.formula),
                      "Dur mit großer Septime, 11 Halbtöne",
                    ],
                    [
                      "m7",
                      formulaHint(THEORY_CHORDS.m7.formula),
                      "Moll mit kleiner Septime, 10 Halbtöne",
                    ],
                    ["7", formulaHint(THEORY_CHORDS["7"].formula), "Dominantsept, Zug nach Hause"],
                    [
                      "Vermindert",
                      formulaHint(THEORY_CHORDS.dim.formula),
                      "Dreiklang ohne Septime",
                    ],
                    ["m7b5", formulaHint(THEORY_CHORDS.m7b5.formula), "Halbvermindert"],
                  ]}
                />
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
                  Die Quinte, 7 Halbtöne, darf fehlen, die Terz selten. Über der Gastfolge reicht
                  oft der Weg vom Akkordton zur Septime des nächsten Akkords.{" "}
                  {mode === "minor"
                    ? `${tonicName} mit kleiner Septime nimmt 0 – 3 – 7 – 10 Halbtöne.`
                    : `${tonicName} mit großer Septime nimmt 0 – 4 – 7 – 11 Halbtöne.`}{" "}
                  G7 ist G – B – D – F: die kleine Septime F, 10 Halbtöne, zieht nach E.
                </p>
              </Fold>
            </div>
          </TheoryChapter>

          <TheoryChapter
            id="variationen"
            index={theoryChapterIndex("variationen", showSpecialModes)}
            title={adminChapterTitle(page, "variationen", "Akkordvariationen")}
            icon="variation"
            open={chapterOpen("variationen")}
            onOpenChange={(open) => setChapterOpen("variationen", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="variationen"
                title={adminChapterTitle(page, "variationen", "Akkordvariationen")}
              />
              <Points
                items={[
                  "Variationen behalten den Grundton und tauschen die Farbe.",
                  "Sus2 ist 0 – 2 – 7 Halbtöne. Sus4 ist 0 – 5 – 7 Halbtöne. Powerchord ist 0 – 7 Halbtöne.",
                  "Formel behalten, Grundton suchen, Form verschieben.",
                  "Am G–B-Übergang den Versatz von 1 Halbton prüfen.",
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
              <Fold
                title="Fortgeschritten: Add9"
                defaultOpen={showSpecialModes}
                key={`add9-${showSpecialModes}`}
              >
                <p className="text-sm">
                  Add9 ist 0 – 4 – 7 – 14 Halbtöne: Dur plus None. Cadd9 legt die None auf C-Dur.
                  Aufpeppen in der Übung meint genau diese Farben: aus Am wird Am7, aus C wird
                  Cadd9, aus D wird Dsus4.
                </p>
                <ChordReadout
                  chord="add9"
                  tonicName={tonicName}
                  tones={chordToneList(key.tonic, "add9", naming)}
                />
                <Board
                  markers={labelMarkersInSemitones(
                    inWindow(
                      formulaMarkers(key, THEORY_CHORDS.add9.formula, {
                        naming,
                        maxFret,
                        labels: "intervals",
                      }),
                      low,
                      high,
                    ),
                    rootPc,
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
        </section>

        <section id="bereich-spielen" className="theory-area">
          <AreaHead
            index={4}
            title={fieldText(page, "areaSpielen", THEORY_AREAS[3].title)}
            lead={fieldText(page, "areaSpielenLead", THEORY_AREAS[3].lead)}
          />
          <TheoryChapter
            id="licks"
            index={theoryChapterIndex("licks", showSpecialModes)}
            title={adminChapterTitle(page, "licks", "Licks, Solos, Improvisation")}
            icon="lick"
            open={chapterOpen("licks")}
            onOpenChange={(open) => setChapterOpen("licks", open)}
          >
            <div>
              <ChapterLead
                page={page}
                id="licks"
                title={adminChapterTitle(page, "licks", "Licks, Solos, Improvisation")}
              />
              <Points
                items={[
                  "Zuerst der Grundton, dann der Dreiklang aus Grundton, Terz und Quinte.",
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
                    Zu jedem Akkord den Zielton festlegen: zuerst Grundton, dann Terz, später
                    Septime.
                  </li>
                  <li>Zwischen den Zieltönen Pentatonik oder Dreiklangstöne spielen.</li>
                  <li>Ein Motiv wiederholen und beim Akkordwechsel nur den Schlusston tauschen.</li>
                  <li>Das Solo auf dem Grundton des ersten Akkords schließen.</li>
                </ol>
                <p className="mt-2 text-sm">
                  Frage und Antwort: die Frage endet offen, oft auf der Quinte oder Sekunde. Die
                  Antwort schließt auf Grundton oder Terz.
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
              index={theoryChapterIndex("modi", showSpecialModes)}
              title={adminChapterTitle(page, "modi", "Kirchentonarten")}
              icon="modes"
              profi
              open={chapterOpen("modi")}
              onOpenChange={(open) => setChapterOpen("modi", open)}
            >
              <div>
                <ChapterLead
                  page={page}
                  id="modi"
                  title={adminChapterTitle(page, "modi", "Kirchentonarten")}
                />
                <p className="theory-explain text-sm">
                  Jede Kirchentonart ist die Dur-Leiter, gelesen von einer anderen Stufe. Ionisch
                  ist Dur, Äolisch ist natürliches Moll. Helligkeit, jeweils 1 Halbton Unterschied:
                  Lydisch, Ionisch, Mixolydisch, Dorisch, Äolisch, Phrygisch, Lokrisch.
                </p>
                <Merksatz>
                  Lydisch, Ionisch, Mixolydisch, Dorisch, Äolisch, Phrygisch, Lokrisch.
                </Merksatz>
                <div className="mt-4 grid min-w-0 gap-4">
                  {CHURCH_MODE_IDS.map((id) => {
                    const built = namedScaleSteps(key.tonic, id, naming);
                    const markers = labelMarkersInSemitones(
                      inWindow(
                        scaleMarkers(key, id, {
                          labels: "intervals",
                          naming,
                          maxFret,
                          position: null,
                        }),
                        low,
                        high,
                      ),
                      rootPc,
                    );
                    return (
                      <article
                        key={id}
                        className="min-w-0 rounded-xl border border-border bg-background/50 p-3"
                      >
                        <h3 className="font-semibold">{SCALES[id].label}</h3>
                        <p className="mt-1 font-semibold">{built.notes.join(" · ")}</p>
                        <p className="mt-1 text-sm">{formulaHint(SCALES[id].formula)}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{built.pattern}</p>
                        <Board
                          markers={markers}
                          low={low}
                          high={high}
                          maxFret={maxFret}
                          naming={naming}
                          label={`${tonicName} ${SCALES[id].label} auf dem Griffbrett`}
                        />
                      </article>
                    );
                  })}
                </div>
                <Fold title="Profi: Fülltöne und Harmonisierung" defaultOpen>
                  <p className="text-sm">
                    Sechs Leitern sind Pentatonik plus zwei Fülltöne im Rechteck. Lydisch und
                    Dorisch setzen beide rechts, Mixolydisch und Phrygisch beide links, Ionisch und
                    Äolisch versetzt. Lokrisch hat die verminderte Quinte, 6 Halbtöne. Über
                    Grundton, Quarte und Quinte liegt in Dur die große Terz, 4 Halbtöne, über
                    Sekunde, Terz, Sexte und Septime die kleine Terz, 3 Halbtöne.
                  </p>
                </Fold>
                <ExerciseHint chapter="modi" />
              </div>
            </TheoryChapter>
          )}
        </section>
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
    <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2">
      {triads.map((triad) => {
        const frets = triad.tones.map((tone) => tone.fret);
        const boardLow = Math.max(0, Math.min(...frets) - 1);
        const boardHigh = Math.min(maxFret, Math.max(...frets) + 1);
        return (
          <article
            key={`${triad.string}-${triad.quality}`}
            className="min-w-0 max-w-full rounded-xl border border-border bg-background/50 p-3"
          >
            <h3 className="font-semibold">
              {triad.chordName} von Saite {triad.stringLabel}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Ausgangston {triad.rootName} auf Saite {triad.stringLabel}, Bund {TRIAD_START_FRET}, 5
              Halbtöne.
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              {triad.tones.map((tone) => (
                <li key={`${tone.string}-${tone.fret}`} className="break-words">
                  <span className="font-semibold">{tone.note}</span>
                  {" · "}
                  {INTERVAL_LABELS[tone.interval]}
                  {" · "}
                  {intervalSemitoneHint(tone.interval)}
                  {" · Saite "}
                  {stringName(tone.string, naming)}
                  {" · Bund "}
                  {tone.fret}
                </li>
              ))}
            </ul>
            <div className="mt-3 min-w-0 max-w-full">
              <Fretboard
                markers={triad.markers}
                lowFret={boardLow}
                highFret={Math.max(boardHigh, boardLow + 3)}
                maxFret={maxFret}
                naming={naming}
                interactive
                allowWholeLage
                fitWindow
                label={`${triad.chordName} Dreiklang von Saite ${triad.stringLabel}`}
              />
            </div>
          </article>
        );
      })}
    </div>
  );
}
