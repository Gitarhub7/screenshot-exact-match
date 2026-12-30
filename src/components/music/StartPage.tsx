import { useEffect, useMemo, useRef, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FretboardBox, type TabContentMode } from "@/components/music/FretboardBox";
import { PracticePlayer, type PlayerSettings } from "@/components/music/PracticePlayer";
import { StartPracticeLink, StartSections } from "@/components/music/StartSections";
import { DEFAULT_KEY_ID, DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import { exercisesQuery, templatesQuery } from "@/lib/data";
import { loadCompletedExercises, persistCompletedExercises, rankExercises } from "@/lib/exercises";
import { DEFAULT_FRETBOARD_LAYERS, filterFretMarkers } from "@/lib/fretboard-layers";
import { lageWindow } from "@/lib/neck-view";
import { progressionChordLine } from "@/lib/progressions";
import { rememberReturnTo } from "@/lib/session";
import { START_HEADLINE, START_HERO, START_PRACTICE_ID } from "@/lib/start-content";
import { fieldText } from "@/lib/page-content";
import { usePageContent } from "@/hooks/use-page-content";
import {
  startTrialExercises,
  startTrialLabel,
  startTrialProgress,
  startTrialShort,
} from "@/lib/start-exercises";
import { lickTemplates, progressionTemplates, soloTemplates } from "@/lib/templates";
import type { RankedExercise } from "@/lib/exercise-catalog";
import { keyFromPc, parseKeyId, type ChordToneRole } from "@/music/core/theory";
import { DEFAULT_POSITION, realizeLick, realizeProgression } from "@/music/guitar/realize";
import { chordFocus } from "@/music/guitar/tab";

const ROLE_LABEL: Record<ChordToneRole, string> = {
  root: "den Grundton",
  third: "die Terz",
  fifth: "die Quinte",
  seventh: "die Septime",
};

function goSignup(navigate: ReturnType<typeof useNavigate>) {
  rememberReturnTo("/");
  void navigate({ to: "/auth", search: { mode: "signup", next: "/" } });
}

/** Public homepage: playable A-minor fretboard, three trial exercises, then signup. */
export function StartPage() {
  const navigate = useNavigate();
  const page = usePageContent("start");
  const { data: templates } = useSuspenseQuery(templatesQuery);
  const { data: exercises } = useSuspenseQuery(exercisesQuery);
  const ranked = rankExercises(exercises);
  const trials = startTrialExercises(ranked);
  const progressions = progressionTemplates(templates);
  const template =
    progressions.find((entry) => entry.template.id === DEFAULT_PROGRESSION_ID) ?? progressions[0];
  const content = template?.content ?? null;
  const key = useMemo(() => parseKeyId(DEFAULT_KEY_ID) ?? keyFromPc(9, "minor"), []);
  const naming = "international" as const;
  const maxFret = 15;
  const position = DEFAULT_POSITION.basis.western;
  const [selectedSegment, setSelectedSegment] = useState(0);
  const [beat, setBeat] = useState<number | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);
  const [active, setActive] = useState<RankedExercise | null>(null);
  const [tabMode, setTabMode] = useState<TabContentMode>("akkordfolge");
  const [player, setPlayer] = useState<PlayerSettings>({
    bpm: 100,
    meter: "4/4",
    barsPerChord: 1,
    countInBars: 1,
    beat: false,
    chords: true,
  });
  const firstPass = useRef(true);
  const lastBeat = useRef<number | null>(null);

  useEffect(() => {
    void loadCompletedExercises(null).then((ids) => {
      setCompleted((current) => [...new Set([...ids, ...current])]);
    });
  }, []);

  useEffect(() => {
    if (active || trials.length === 0) return;
    const next = trials.find((exercise) => !completed.includes(exercise.id)) ?? trials[0] ?? null;
    setActive(next);
  }, [active, trials, completed]);

  const piece = useMemo(
    () =>
      content
        ? realizeProgression(content, key, {
            variant: "basis",
            meter: "4/4",
            barsPerChord: player.barsPerChord,
            maxFret,
            position,
          })
        : null,
    [content, key, player.barsPerChord, position],
  );

  const lickPiece = useMemo(() => {
    const lick = lickTemplates(templates)[0];
    if (!lick) return null;
    try {
      return realizeLick(lick.content, key, { maxFret, position });
    } catch {
      return null;
    }
  }, [templates, key, position]);

  const soloPiece = useMemo(() => {
    const solo = soloTemplates(templates)[0];
    if (!solo) return null;
    try {
      return realizeLick(solo.content, key, { maxFret, position });
    } catch {
      return null;
    }
  }, [templates, key, position]);

  if (!content || !piece) {
    return (
      <div className="min-h-screen">
        <AppHeader compact hideSlogan />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="font-display text-3xl font-semibold">{START_HEADLINE}</h1>
          <p className="mt-3 text-muted-foreground">Die Startübung konnte nicht geladen werden.</p>
        </main>
      </div>
    );
  }

  const playingSegment =
    beat === null
      ? null
      : piece.segments.find(
          (segment) => beat >= segment.start && beat < segment.start + segment.duration,
        );
  const focusIndex = playingSegment
    ? playingSegment.index
    : Math.min(selectedSegment, piece.segments.length - 1);
  const targetRole: ChordToneRole =
    active?.kind === "target_note" ? (active.content.tone ?? "third") : "third";
  const focus = chordFocus(piece, focusIndex, {
    labels: "notes",
    naming,
    targetRole,
    fullNeck: true,
  });
  const layers = {
    ...DEFAULT_FRETBOARD_LAYERS,
    target: Boolean(active?.kind === "target_note"),
  };
  const fretMarkers = filterFretMarkers(focus.markers, layers);
  const nextSegment =
    piece.segments.find(
      (segment) =>
        segment.index > focusIndex && segment.chordIndex !== piece.segments[focusIndex]?.chordIndex,
    ) ??
    piece.segments.find((segment) => segment.chordIndex !== piece.segments[focusIndex]?.chordIndex);
  const [boardLow, boardHigh] = lageWindow(position, maxFret);
  const completedSet = new Set(completed);
  const progress = startTrialProgress(trials, completedSet);
  const chords = progressionChordLine(content, key, naming);

  const onBeat = (next: number | null) => {
    if (next !== null && lastBeat.current !== null && next < lastBeat.current - 1) {
      firstPass.current = false;
    }
    lastBeat.current = next;
    setBeat(next);
  };

  const showOverlay =
    Boolean(active) && playing && (count !== null || (beat !== null && firstPass.current));

  const markDone = async (exercise: RankedExercise) => {
    const next = [...completed, exercise.id];
    setCompleted(next);
    await persistCompletedExercises(null, next);
    const remaining = trials.filter((entry) => !next.includes(entry.id));
    if (remaining.length === 0) {
      goSignup(navigate);
      return;
    }
    setActive(remaining[0] ?? null);
  };

  const resetRun = () => {
    firstPass.current = true;
    lastBeat.current = null;
    setBeat(null);
    setCount(null);
    setPlaying(false);
  };

  return (
    <div className="min-h-screen overflow-x-hidden pb-12 sm:pb-20">
      <AppHeader compact hideSlogan />
      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-8 sm:py-10">
        <section aria-labelledby="start-hero-heading">
          <h1
            id="start-hero-heading"
            className="font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl"
          >
            {fieldText(page, "heroTitle", START_HERO.title)}{" "}
            <span className="whitespace-nowrap text-primary">
              {fieldText(page, "heroAccent", START_HERO.accent)}
            </span>
          </h1>
          <p className="mt-5 max-w-2xl leading-relaxed text-muted-foreground">
            {fieldText(page, "heroText", START_HERO.text)}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <StartPracticeLink>{fieldText(page, "heroCta", START_HERO.cta)}</StartPracticeLink>
            <p className="text-sm font-medium text-muted-foreground">
              {fieldText(page, "audience", START_HERO.audience)}
            </p>
          </div>
        </section>

        <section
          id={START_PRACTICE_ID}
          tabIndex={-1}
          className="mt-8 scroll-mt-20 outline-none sm:mt-10"
          aria-labelledby="start-board-heading"
        >
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="start-board-heading" className="sr-only">
                A-Moll Akkordfolge auf dem Griffbrett
              </h2>
              <p className="font-display text-2xl font-semibold sm:text-3xl">{chords}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                A-Moll · {player.bpm} BPM · Taktart 4/4 · mit Akkordbegleitung
              </p>
            </div>
            <p className="text-sm font-semibold text-primary" aria-live="polite">
              Fortschritt {progress.done}/{progress.total}
            </p>
          </div>

          <FretboardBox
            markers={fretMarkers}
            lowFret={boardLow}
            highFret={boardHigh}
            maxFret={maxFret}
            naming={naming}
            boardLabel="Holzgriffbrett mit Akkordtönen der Folge Am – F – C – G"
            piece={piece}
            beat={beat}
            diagrams={piece.segments.map((segment) => ({ segment }))}
            focusIndex={focusIndex}
            nextIndex={nextSegment?.index ?? null}
            onSelectSegment={setSelectedSegment}
            showTargetLayer={Boolean(active?.kind === "target_note")}
            lickPiece={lickPiece}
            soloPiece={soloPiece}
            tabMode={tabMode}
            onTabMode={setTabMode}
            emphasis
            stageClassName="fretboard-stage-hero"
            overlay={
              showOverlay && active ? (
                <div
                  className="pointer-events-none absolute inset-x-2 top-2 z-10 rounded-lg border border-primary/50 bg-background/90 px-3 py-2 shadow-soft"
                  data-testid="trial-overlay"
                >
                  <p className="text-xs font-semibold text-primary">{startTrialLabel(active)}</p>
                  <p className="mt-1 text-sm leading-snug">
                    {active.kind === "target_note"
                      ? `Spiele bei jedem Akkordwechsel ${ROLE_LABEL[targetRole]}.`
                      : startTrialShort(active)}
                  </p>
                  <ol className="mt-2 list-decimal space-y-0.5 pl-4 text-sm">
                    {active.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              ) : null
            }
          />

          <div className="mt-3">
            <PracticePlayer
              label="Play und Akkordbegleitung"
              piece={piece}
              settings={player}
              startMode
              onSettings={(patch) =>
                setPlayer((state) => ({ ...state, ...patch, meter: "4/4", beat: false, chords: true }))
              }
              onBeat={onBeat}
              onCount={setCount}
              onPlayingChange={(next) => {
                setPlaying(next);
                if (next) {
                  firstPass.current = true;
                  lastBeat.current = null;
                }
              }}
              onCancel={resetRun}
            />
          </div>
        </section>

        <section className="mt-8" aria-labelledby="start-trials-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="start-trials-heading" className="font-display text-2xl font-semibold">
              Drei Übungen zum Ausprobieren
            </h2>
            <p className="text-sm text-muted-foreground">
              Ohne Konto. Danach speicherst du den Fortschritt.
            </p>
          </div>
          <ol className="mt-4 grid gap-3 md:grid-cols-3">
            {trials.map((exercise, index) => {
              const done = completedSet.has(exercise.id);
              const running = active?.id === exercise.id;
              return (
                <li
                  key={exercise.id}
                  className={
                    running
                      ? "rounded-2xl border border-primary bg-accent/40 p-4 sm:p-5"
                      : "rounded-2xl border border-border bg-card/70 p-4 sm:p-5"
                  }
                >
                  <p className="text-xs font-semibold text-muted-foreground">Übung {index + 1}</p>
                  <h3 className="mt-1 text-lg font-semibold">{startTrialLabel(exercise)}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{startTrialShort(exercise)}</p>
                  {done && (
                    <p className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-success">
                      <Check className="size-4" /> Geschafft
                    </p>
                  )}
                  <div className="mt-3">
                    <Button
                      className="h-11"
                      variant={running ? "secondary" : "default"}
                      onClick={() => setActive(exercise)}
                    >
                      {running ? "Übung läuft" : "Übung starten"}
                    </Button>
                  </div>
                  {running && !done && (
                    <TrialSteps exercise={exercise} onDone={() => markDone(exercise)} />
                  )}
                </li>
              );
            })}
          </ol>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              className="h-12 px-5 text-base"
              onClick={() => goSignup(navigate)}
            >
              Weitere Übungen
            </Button>
            <p className="text-sm text-muted-foreground">
              Mit E-Mail anmelden, Fortschritt speichern und alle Übungen öffnen.
            </p>
          </div>
        </section>

        <StartSections piece={piece} />
      </main>
    </div>
  );
}

function TrialSteps({
  exercise,
  onDone,
}: {
  exercise: RankedExercise;
  onDone: () => Promise<void>;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const remaining = exercise.steps.filter((_, index) => !checked[`${exercise.id}:${index}`]).length;
  const allChecked = remaining === 0;
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs text-muted-foreground">Hake die Schritte ab.</p>
      <ol className="space-y-2">
        {exercise.steps.map((step, index) => {
          const id = `${exercise.id}:${index}`;
          return (
            <li key={id} className="flex min-h-9 items-start gap-3">
              <Checkbox
                id={id}
                className="mt-0.5 size-5"
                checked={checked[id] === true}
                onCheckedChange={(value) =>
                  setChecked((state) => ({ ...state, [id]: value === true }))
                }
              />
              <Label htmlFor={id} className="text-sm font-normal leading-snug">
                {step}
              </Label>
            </li>
          );
        })}
      </ol>
      <Button
        variant="secondary"
        className="h-11"
        disabled={!allChecked}
        onClick={() => void onDone()}
      >
        {allChecked ? "Übung abhaken" : "Erst alle Schritte abhaken"}
      </Button>
    </div>
  );
}
