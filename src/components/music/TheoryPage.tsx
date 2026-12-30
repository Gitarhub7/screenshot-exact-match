import { useMemo, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { CompactSelect, PageHeader, Panel, Segmented } from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { useGuitar } from "@/hooks/use-guitar";
import {
  CHURCH_MODE_IDS,
  THEORY_CHORDS,
  THEORY_CHORD_IDS,
  THEORY_INTERVALS,
  TRIAD_START_FRET,
  chordToneList,
  formulaMarkers,
  intervalMarkers,
  namedScaleSteps,
  scaleWindow,
  triadsFromEachString,
  type TheoryChordId,
} from "@/lib/theory-content";
import {
  INTERVAL_LABELS,
  SCALES,
  formatNote,
  keyFromPc,
  transpose,
  type IntervalName,
  type Mode,
  type ScaleId,
} from "@/music/core/theory";
import { STRING_COUNT, stringName } from "@/music/guitar/fretboard";
import { scaleMarkers } from "@/music/guitar/tab";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText, spanText } from "@/lib/page-content";

export function TheoryPage() {
  const page = usePageContent("theorie");
  const { naming, maxFret, showSpecialModes } = useGuitar();
  const sectionHint = (id: string, fallback: string) => {
    const paragraph = page.sections
      .find((section) => section.id === id)
      ?.blocks.find((block) => block.type === "paragraph");
    return paragraph && paragraph.type === "paragraph" ? spanText(paragraph.spans) : fallback;
  };
  const sectionTitle = (id: string, fallback: string) => {
    const heading = page.sections
      .find((section) => section.id === id)
      ?.blocks.find((block) => block.type === "heading");
    return heading && heading.type === "heading" ? spanText(heading.spans) : fallback;
  };
  const [mode, setMode] = useState<Mode>("major");
  const [pc, setPc] = useState(0);
  const [intervalName, setIntervalName] = useState<IntervalName>("5");
  const [chord, setChord] = useState<TheoryChordId>("maj");
  const [triadQuality, setTriadQuality] = useState<"maj" | "m">("maj");
  const [openMode, setOpenMode] = useState<string>("");
  const key = keyFromPc(pc, mode);
  const scale: ScaleId = mode === "major" ? "major" : "naturalMinor";
  const [low, high] = scaleWindow(maxFret);
  const steps = namedScaleSteps(key.tonic, scale, naming);
  const scaleBoard = useMemo(
    () =>
      scaleMarkers(key, scale, { labels: "intervals", naming, maxFret, position: null }).filter(
        (marker) => marker.fret >= low && marker.fret <= high,
      ),
    [key, scale, naming, maxFret, low, high],
  );
  const intervalBoard = useMemo(
    () =>
      intervalMarkers(key, intervalName, { naming, maxFret }).filter(
        (marker) => marker.fret >= low && marker.fret <= high,
      ),
    [key, intervalName, naming, maxFret, low, high],
  );
  const chordBoard = useMemo(
    () =>
      formulaMarkers(key, THEORY_CHORDS[chord].formula, {
        naming,
        maxFret,
        labels: "intervals",
      }).filter((marker) => marker.fret >= low && marker.fret <= high),
    [key, chord, naming, maxFret, low, high],
  );
  const triads = useMemo(
    () => triadsFromEachString(triadQuality, { naming, maxFret }),
    [triadQuality, naming, maxFret],
  );
  const chordTones = chordToneList(key.tonic, chord, naming);

  return (
    <div className="min-h-screen overflow-x-hidden pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-8">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] min-w-0 space-y-5 px-4 py-4 sm:px-8 sm:py-8">
        <PageHeader
          title={fieldText(page, "title", "Theorie")}
          lead={fieldText(
            page,
            "lead",
            "Tonleitern, Intervalle und Akkorde mit den passenden Tönen auf dem Griffbrett.",
          )}
        />

        <div className="grid min-w-0 grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
          <CompactSelect
            toolbar
            className="min-w-0 sm:w-36"
            label="Grundton"
            value={pc}
            onChange={setPc}
            options={Array.from({ length: 12 }, (_, value) => ({
              value,
              label: formatNote(keyFromPc(value, mode).tonic, naming),
            }))}
          />
          <Segmented
            label="Tongeschlecht"
            value={mode}
            onChange={setMode}
            options={[
              { value: "major", label: "Dur" },
              { value: "minor", label: "Moll" },
            ]}
          />
        </div>

        <Panel
          title={`${formatNote(key.tonic, naming)} ${SCALES[scale].label}`}
          hint={sectionHint(
            "scale",
            "Sieben Töne, dazwischen Ganz- und Halbtonschritte. Der letzte Schritt führt zurück zum Grundton.",
          )}
        >
          <p className="font-display text-xl font-semibold">{steps.notes.join(" · ")}</p>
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
          <div className="mt-4">
            <Fretboard
              markers={scaleBoard}
              lowFret={low}
              highFret={high}
              maxFret={maxFret}
              naming={naming}
              interactive
              allowWholeLage
              label={`${formatNote(key.tonic, naming)} ${SCALES[scale].label} auf dem Griffbrett`}
            />
            <div className="mt-3">
              <FretboardLegend scaleOnly withTarget={false} withPlayed={false} />
            </div>
          </div>
        </Panel>

        {showSpecialModes && (
          <Panel
            title={sectionTitle("modes", "Kirchentonarten")}
            hint={sectionHint(
              "modes",
              "Jede Kirchentonart beginnt auf einer anderen Stufe der Dur-Tonleiter. Klappe eine Tonart auf, um Aufbau und Griffbrett zu sehen.",
            )}
          >
            <Accordion
              type="single"
              collapsible
              value={openMode}
              onValueChange={setOpenMode}
            >
              {CHURCH_MODE_IDS.map((id) => {
                const built = namedScaleSteps(key.tonic, id, naming);
                const markers = scaleMarkers(key, id, {
                  labels: "intervals",
                  naming,
                  maxFret,
                  position: null,
                }).filter((marker) => marker.fret >= low && marker.fret <= high);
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
                          label={`${formatNote(key.tonic, naming)} ${SCALES[id].label} auf dem Griffbrett`}
                        />
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </Panel>
        )}

        <Panel
          title={sectionTitle("intervals", "Intervalle")}
          hint={sectionHint(
            "intervals",
            "Ein Intervall misst den Abstand vom Grundton. Wähle ein Intervall, dann siehst du Grundton und Zielton auf dem Griffbrett.",
          )}
        >
          <CompactSelect
            toolbar
            className="max-w-xs"
            label="Intervall"
            value={intervalName}
            onChange={setIntervalName}
            options={THEORY_INTERVALS.map((name) => ({
              value: name,
              label: `${INTERVAL_LABELS[name]} (${name})`,
            }))}
          />
          <p className="mt-3 text-sm">
            Von {formatNote(key.tonic, naming)} ist {INTERVAL_LABELS[intervalName]} der Ton{" "}
            {formatNote(transpose(key.tonic, intervalName), naming)}.
          </p>
          <div className="mt-4">
            <Fretboard
              markers={intervalBoard}
              lowFret={low}
              highFret={high}
              maxFret={maxFret}
              naming={naming}
              interactive
              allowWholeLage
              label={`Intervall ${INTERVAL_LABELS[intervalName]} von ${formatNote(key.tonic, naming)}`}
            />
          </div>
        </Panel>

        <Panel
          title={sectionTitle("chords", "Akkorde")}
          hint={sectionHint("chords", "Jeder Akkord ist eine feste Auswahl von Intervallen über dem Grundton.")}
        >
          <div className="flex flex-wrap gap-1.5">
            {THEORY_CHORD_IDS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={chord === id}
                onClick={() => setChord(id)}
                className={
                  chord === id
                    ? "min-h-11 rounded-lg border border-primary bg-primary px-3 text-sm font-medium text-primary-foreground"
                    : "min-h-11 rounded-lg border border-border bg-secondary px-3 text-sm font-medium"
                }
              >
                {THEORY_CHORDS[id].label}
              </button>
            ))}
          </div>
          <ul className="mt-4 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {chordTones.map((tone) => (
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
          <div className="mt-4">
            <Fretboard
              markers={chordBoard}
              lowFret={low}
              highFret={high}
              maxFret={maxFret}
              naming={naming}
              interactive
              allowWholeLage
              label={`${THEORY_CHORDS[chord].label} von ${formatNote(key.tonic, naming)} auf dem Griffbrett`}
            />
            <div className="mt-3">
              <FretboardLegend withTarget={false} withPlayed={false} withScale={false} />
            </div>
          </div>
        </Panel>

        <Panel
          title={sectionTitle("triads", "Dur- und Moll-Dreiklänge von jeder Saite")}
          hint={sectionHint(
            "triads",
            `Ausgangston ist jeweils der ${TRIAD_START_FRET}. Bund der Saite. Der Dreiklang liegt auf dieser und den benachbarten Saiten.`,
          )}
        >
          <Segmented
            label="Dreiklang"
            value={triadQuality}
            onChange={setTriadQuality}
            options={[
              { value: "maj", label: "Dur" },
              { value: "m", label: "Moll" },
            ]}
          />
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
                    Ausgangston {triad.rootName} auf Saite {triad.stringLabel}, Bund{" "}
                    {TRIAD_START_FRET}.{" "}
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
          <p className="sr-only">{STRING_COUNT} Saiten</p>
        </Panel>
      </main>
    </div>
  );
}
