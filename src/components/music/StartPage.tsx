import { useEffect, useMemo, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Fretboard } from "@/components/music/Fretboard";
import { PracticePlayer, type PlayerSettings } from "@/components/music/PracticePlayer";
import { APP_LEAD, APP_SLOGAN } from "@/config/app";
import { DEFAULT_KEY_ID, DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import { exercisesQuery, templatesQuery } from "@/lib/data";
import { loadCompletedExercises, persistCompletedExercises, rankExercises } from "@/lib/exercises";
import { DEFAULT_FRETBOARD_LAYERS, filterFretMarkers } from "@/lib/fretboard-layers";
import { lageWindow } from "@/lib/neck-view";
import { progressionChordLine } from "@/lib/progressions";
import { rememberReturnTo } from "@/lib/session";
import { startTrialExercises, startTrialLabel, startTrialProgress } from "@/lib/start-exercises";
import { progressionTemplates } from "@/lib/templates";
import type { RankedExercise } from "@/lib/exercise-catalog";
import {
  chordSymbol,
  keyFromPc,
  notePc,
  parseKeyId,
  type ChordToneRole,
} from "@/music/core/theory";
import { DEFAULT_POSITION, realizeProgression } from "@/music/guitar/realize";
import { chordFocus } from "@/music/guitar/tab";

const BENEFITS = [
  {
    title: "Alle Tonarten und Lagen",
    text: "Dieselbe Akkordfolge bleibt spielbar, wenn du die Tonart wechselst oder die Hand verschiebst.",
  },
  {
    title: "Westerngitarre und E-Gitarre",
    text: "Griffbrett, Lage und höchster Bund folgen dem Instrument, das du wirklich spielst.",
  },
  {
    title: "Backing Tracks",
    text: "Der Begleitloop hält Puls und Akkorde, damit du dich auf die passenden Töne konzentrierst.",
  },
  {
    title: "Konzept vor Muster",
    text: "Zuerst verstehen, welcher Ton wann trägt. Fingerformen kommen danach, nicht davor.",
  },
] as const;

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
  const { data: templates } = useSuspenseQuery(templatesQuery);
  const { data: exercises } = useSuspenseQuery(exercisesQuery);
  const ranked = rankExercises(exercises);
  const trials = startTrialExercises(ranked);
  const progressions = progressionTemplates(templates);
  const template =
    progressions.find((entry) => entry.template.id === DEFAULT_PROGRESSION_ID) ?? progressions[0];
  const content = template?.content ?? null;
  const parsedKey = parseKeyId(DEFAULT_KEY_ID);
  const key = parsedKey ? keyFromPc(notePc(parsedKey.tonic), "minor") : keyFromPc(9, "minor");
  const naming = "international" as const;
  const maxFret = 15;
  const position = DEFAULT_POSITION.basis.western;
  const [selectedSegment, setSelectedSegment] = useState(0);
  const [beat, setBeat] = useState<number | null>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const [active, setActive] = useState<RankedExercise | null>(null);
  const [player, setPlayer] = useState<PlayerSettings>({
    bpm: 100,
    meter: "4/4",
    barsPerChord: 1,
    countInBars: 1,
    beat: true,
    chords: true,
  });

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
            meter: player.meter,
            barsPerChord: player.barsPerChord,
            maxFret,
            position,
          })
        : null,
    [content, key, player.meter, player.barsPerChord, position],
  );

  if (!content || !piece) {
    return (
      <div className="min-h-screen">
        <AppHeader compact hideSlogan />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="font-display text-3xl font-semibold">{APP_SLOGAN}</h1>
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
  const focusSegment = piece.segments[focusIndex];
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
  const currentChordName = focusSegment
    ? chordSymbol(focusSegment.resolved.root, focusSegment.resolved.quality, naming)
    : "";
  const nextChordName = nextSegment
    ? chordSymbol(nextSegment.resolved.root, nextSegment.resolved.quality, naming)
    : "";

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

  return (
    <div className="min-h-screen overflow-x-hidden pb-12">
      <AppHeader compact hideSlogan />
      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-8 sm:py-10">
        <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl">
          {APP_SLOGAN}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          {APP_LEAD}
        </p>

        <section className="mt-8" aria-labelledby="start-board-heading">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="start-board-heading" className="sr-only">
                A-Moll Akkordfolge auf dem Griffbrett
              </h2>
              <p className="font-display text-2xl font-semibold sm:text-3xl">{chords}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                A-Moll · 100 BPM · Play und Backing
              </p>
            </div>
            <p className="text-sm font-semibold text-primary" aria-live="polite">
              Fortschritt {progress.done}/{progress.total}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card/50 px-3 py-3 sm:px-5 sm:py-4">
            <div className="mb-3 flex flex-wrap items-end gap-2">
              {focusSegment && (
                <div className="rounded-lg border border-primary bg-accent px-3 py-1.5">
                  <p className="text-xs text-muted-foreground">Aktuell</p>
                  <p className="font-display text-2xl font-semibold leading-none sm:text-3xl">
                    {currentChordName}
                  </p>
                </div>
              )}
              {nextSegment && (
                <div className="rounded-lg border border-border px-3 py-1.5">
                  <p className="text-xs text-muted-foreground">Als Nächstes</p>
                  <p className="font-display text-xl font-semibold leading-none text-muted-foreground sm:text-2xl">
                    {nextChordName}
                  </p>
                </div>
              )}
            </div>

            {active && (
              <p className="mb-3 rounded-lg border border-primary/40 bg-accent/40 px-3 py-2 text-sm leading-relaxed">
                <span className="font-semibold text-primary">{startTrialLabel(active)}. </span>
                {active.kind === "target_note"
                  ? `Spiele bei jedem Akkordwechsel ${ROLE_LABEL[targetRole]}. Der Ton pulsiert auf dem Griffbrett.`
                  : active.instruction}
              </p>
            )}

            <Fretboard
              markers={fretMarkers}
              lowFret={boardLow}
              highFret={boardHigh}
              maxFret={maxFret}
              naming={naming}
              interactive
              emphasis
              stageClassName="fretboard-stage-hero"
              label="Holzgriffbrett mit Akkordtönen der Folge Am – F – C – G"
            />

            <div className="mt-3">
              <PracticePlayer
                label="Play und Backing"
                piece={piece}
                settings={player}
                backingToggles
                onSettings={(patch) => setPlayer((state) => ({ ...state, ...patch }))}
                onBeat={setBeat}
              />
            </div>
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
                      ? "rounded-xl border border-primary bg-accent/30 p-4"
                      : "rounded-xl border border-border bg-card/40 p-4"
                  }
                >
                  <p className="text-xs font-semibold text-muted-foreground">Übung {index + 1}</p>
                  <h3 className="mt-1 text-lg font-semibold">{startTrialLabel(exercise)}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{exercise.instruction}</p>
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
            <Button className="h-12 px-5 text-base" onClick={() => goSignup(navigate)}>
              Weitere Übungen
            </Button>
            <p className="text-sm text-muted-foreground">
              Mit E-Mail anmelden, Fortschritt speichern und alle Übungen öffnen.
            </p>
          </div>
        </section>

        <section className="mt-12" aria-labelledby="start-benefits-heading">
          <h2 id="start-benefits-heading" className="font-display text-2xl font-semibold">
            Was du damit übst
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {BENEFITS.map((benefit) => (
              <li key={benefit.title} className="border-t border-border pt-3">
                <h3 className="text-base font-semibold">{benefit.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{benefit.text}</p>
              </li>
            ))}
          </ul>
        </section>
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
      <p className="text-xs text-muted-foreground">
        Hake die Schritte ab, wenn du sie gespielt hast.
      </p>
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
