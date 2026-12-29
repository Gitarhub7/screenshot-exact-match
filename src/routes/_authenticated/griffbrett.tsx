import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChordDiagram } from "@/components/music/ChordDiagram";
import {
  CompactSelect,
  PageHeader,
  Panel,
  Segmented,
  StateMessage,
} from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { FretboardExerciseCard } from "@/components/music/FretboardExerciseCard";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import {
  exerciseIntervalLabel,
  exerciseSemitones,
  fretboardExercisePair,
  nextFretboardExercise,
  nextRandomPc,
  nextStringIndex,
  orderedFretboardExercises,
  practiceRoots,
  loadCompletedFretboardExercises,
  stringWalkFrets,
  persistCompletedFretboardExercises,
  type FretboardExercise,
} from "@/lib/fretboard-exercises";
import { bundledExercises } from "@/lib/bundled-exercises";
import { authUserQuery, exercisesQuery } from "@/lib/data";
import { fretboardExercisesFromCatalog } from "@/lib/exercise-catalog";
import {
  CHORD_QUALITIES,
  CHORD_QUALITY_IDS,
  INTERVAL_LABELS,
  INTERVAL_NAMES,
  SCALE_IDS,
  SCALES,
  type ChordQuality,
  type IntervalName,
  type Mode,
  type Naming,
  type ScaleId,
  chordNotes,
  chordSymbol,
  formatNote,
  interval,
  intervalFromSemitones,
  keyFromPc,
  mod,
} from "@/music/core/theory";
import {
  STRING_COUNT,
  availablePositions,
  clampPosition,
  pcAt,
  pitchAt,
  stringName,
} from "@/music/guitar/fretboard";
import { voicingFor, voicingsAcrossNeck } from "@/music/guitar/voicings";
import { lageOptionLabel, lageWindow } from "@/lib/neck-view";
import { intervalTargets, scaleMarkers, type FretMarker } from "@/music/guitar/tab";

export const Route = createFileRoute("/_authenticated/griffbrett")({
  head: () => ({ meta: [{ title: `Griffbrett – ${APP_NAME}` }] }),
  component: FretboardPage,
});

type LabelChoice = "off" | "notes" | "degrees";
type BoardView = "scales" | "chords";
type IntervalChoice = "off" | IntervalName;

interface RunState {
  stringIndex: number;
  fretIndex: number;
  randomPc: number;
  randomCount: number;
  rootIndex: number;
  found: { string: number; fret: number }[];
  scaleIndex: number;
  complete: boolean;
  feedback: string | null;
}

const EMPTY_RUN: RunState = {
  stringIndex: 0,
  fretIndex: 0,
  randomPc: 0,
  randomCount: 0,
  rootIndex: 0,
  found: [],
  scaleIndex: 0,
  complete: false,
  feedback: null,
};

const INTERVAL_CLICKS = 2;
const INTERVAL_CHOICES = [...INTERVAL_NAMES].sort(
  (left, right) =>
    interval(left).semitones - interval(right).semitones ||
    interval(left).number - interval(right).number,
);

function FretboardPage() {
  const { naming, maxFret } = useGuitar();
  const { data: user } = useQuery(authUserQuery);
  const { data: exerciseRows } = useQuery({
    ...exercisesQuery,
    placeholderData: bundledExercises(),
  });
  const catalog = useMemo(
    () =>
      orderedFretboardExercises(
        fretboardExercisesFromCatalog(exerciseRows ?? bundledExercises(), "fretboard_scale"),
      ),
    [exerciseRows],
  );
  const chordCatalog = useMemo(
    () =>
      orderedFretboardExercises(
        fretboardExercisesFromCatalog(exerciseRows ?? bundledExercises(), "fretboard_chord"),
      ),
    [exerciseRows],
  );
  const [view, setView] = useState<BoardView>("scales");
  const [mode, setMode] = useState<Mode>("minor");
  const [keyPc, setKeyPc] = useState(4);
  const [scale, setScale] = useState<ScaleId>("naturalMinor");
  const [quality, setQuality] = useState<ChordQuality>("maj");
  const [labels, setLabels] = useState<LabelChoice>("notes");
  const [revealed, setRevealed] = useState<{ string: number; fret: number }[]>([]);
  const [position, setPosition] = useState<number | null>(0);
  const [selected, setSelected] = useState<{ string: number; fret: number } | null>(null);
  const [intervalName, setIntervalName] = useState<IntervalChoice>("off");
  const [active, setActive] = useState<FretboardExercise | null>(null);
  const [run, setRun] = useState<RunState>(EMPTY_RUN);
  const [completed, setCompleted] = useState<string[]>([]);
  const [allOpen, setAllOpen] = useState(false);
  const [boardReset, setBoardReset] = useState(0);

  useEffect(() => {
    if (!user) return;
    void loadCompletedFretboardExercises(user.id).then(setCompleted);
  }, [user]);

  const scaleKey = keyFromPc(keyPc, mode);
  const chordKey = keyFromPc(keyPc, "major");
  const positions = availablePositions(maxFret);
  const completedSet = useMemo(() => new Set(completed), [completed]);
  const activeCatalog = view === "chords" ? chordCatalog : catalog;
  const visible = fretboardExercisePair(activeCatalog, completedSet);
  const nextExercise = nextFretboardExercise(activeCatalog, completedSet);
  const labelMode = labels === "degrees" ? "intervals" : "notes";
  const baseMarkers = useMemo(
    () => scaleMarkers(scaleKey, scale, { labels: labelMode, naming, maxFret, position }),
    [scaleKey, scale, labelMode, naming, maxFret, position],
  );
  const neckMarkers = useMemo(
    () => scaleMarkers(scaleKey, scale, { labels: labelMode, naming, maxFret, position: null }),
    [scaleKey, scale, labelMode, naming, maxFret],
  );
  const scalePath = useMemo(
    () => [...baseMarkers].sort((a, b) => a.midi - b.midi || a.string - b.string),
    [baseMarkers],
  );
  const roots = practiceRoots(keyPc, mode);
  const lowFret = position === null ? 0 : position;
  const highFret = position === null ? maxFret : Math.min(maxFret, position + 4);
  const walk =
    active?.kind === "strings"
      ? stringWalkFrets(maxFret, active.direction ?? "up").filter(
          (fret) => fret >= lowFret && fret <= highFret,
        )
      : [];
  const voicings = useMemo(
    () => voicingsAcrossNeck(chordKey.tonic, quality, maxFret, positions),
    [chordKey.tonic, quality, maxFret, positions],
  );
  const fallback = useMemo(() => {
    try {
      return voicingFor(chordKey.tonic, quality, { maxFret, position: 0, style: "full" });
    } catch {
      return null;
    }
  }, [chordKey.tonic, quality, maxFret]);
  const showIntervals = view === "scales" && !active && intervalName !== "off";
  const intervalLabel = intervalName === "off" ? "" : INTERVAL_LABELS[intervalName];

  const startExercise = (exercise: FretboardExercise) => {
    setActive(exercise);
    setView(exercise.kind === "chord_builder" ? "chords" : "scales");
    setSelected(null);
    if (exercise.scale) {
      setScale(exercise.scale);
      setMode(SCALES[exercise.scale].family);
    }
    if (exercise.mode) setMode(exercise.mode);
    if (exercise.position !== undefined) {
      setPosition(
        exercise.position === null || positions.includes(exercise.position)
          ? exercise.position
          : clampPosition(exercise.position, maxFret),
      );
      setBoardReset((value) => value + 1);
    }
    if (exercise.defaultRootPc !== undefined) setKeyPc(exercise.defaultRootPc);
    setLabels(exercise.hideLabels === false ? "notes" : "off");
    setRevealed([]);
    setRun({
      ...EMPTY_RUN,
      randomPc: nextRandomPc(null),
      feedback: null,
    });
    setAllOpen(false);
  };

  const markDone = (exercise: FretboardExercise) => {
    if (!user) return;
    const next = [...new Set([...completed, exercise.id])];
    setCompleted(next);
    void persistCompletedFretboardExercises(user.id, next);
    if (active?.id === exercise.id) setActive(null);
  };

  const changeRoot = (next: number) => {
    setKeyPc(next);
    setSelected(null);
    setRevealed([]);
    if (active && active.kind !== "strings") {
      setRun((state) => ({
        ...EMPTY_RUN,
        randomPc: active.kind === "random" ? state.randomPc : nextRandomPc(null),
        feedback: null,
      }));
    }
  };

  const onBoardClick = (marker: { string: number; fret: number; midi: number }) => {
    setRevealed((places) =>
      places.some((place) => place.string === marker.string && place.fret === marker.fret)
        ? places
        : [...places, { string: marker.string, fret: marker.fret }],
    );
    if (!active) {
      setSelected({ string: marker.string, fret: marker.fret });
      return;
    }
    if (run.complete) return;
    const pc = mod(marker.midi, 12);
    if (active.kind === "strings") {
      const fret = walk[run.fretIndex];
      const correct = marker.string === run.stringIndex && marker.fret === fret;
      if (!correct) {
        setRun((state) => ({ ...state, feedback: "Nicht dieser Bund." }));
        return;
      }
      const nextFret = run.fretIndex + 1;
      if (nextFret < walk.length) {
        setRun((state) => ({ ...state, fretIndex: nextFret, feedback: "Richtig." }));
        return;
      }
      const nextString = nextStringIndex(run.stringIndex);
      setRun((state) => ({
        ...state,
        stringIndex: nextString ?? state.stringIndex,
        fretIndex: 0,
        complete: nextString === null,
        feedback: nextString === null ? "Alle Saiten durch. Hake die Schritte ab." : "Richtig.",
      }));
      return;
    }
    if (active.kind === "random") {
      if (pc !== run.randomPc) {
        setRun((state) => ({ ...state, feedback: "Das ist nicht der genannte Ton." }));
        return;
      }
      setRun((state) => ({
        ...state,
        randomPc: nextRandomPc(state.randomPc),
        randomCount: state.randomCount + 1,
        feedback: "Richtig.",
      }));
      return;
    }
    if (active.kind === "chord_builder") {
      setSelected({ string: marker.string, fret: marker.fret });
      return;
    }
    if (active.kind === "intervals") {
      const root = roots[run.rootIndex] ?? keyPc;
      const expected = mod(root + exerciseSemitones(active), 12);
      const repeated = run.found.some(
        (place) => place.string === marker.string && place.fret === marker.fret,
      );
      if (pc !== expected || repeated) {
        setRun((state) => ({
          ...state,
          feedback: repeated
            ? "Diese Stelle hast du schon. Nimm eine andere Saite oder Lage."
            : "Das ist nicht der gesuchte Intervallton.",
        }));
        return;
      }
      const found = [...run.found, { string: marker.string, fret: marker.fret }];
      if (found.length < INTERVAL_CLICKS) {
        setRun((state) => ({
          ...state,
          found,
          feedback: "Richtig. Dieselbe Intervallnote noch einmal, an einer anderen Stelle.",
        }));
        return;
      }
      const nextRoot = run.rootIndex + 1;
      setRun((state) => ({
        ...state,
        rootIndex: nextRoot < roots.length ? nextRoot : state.rootIndex,
        found: [],
        complete: nextRoot >= roots.length,
        feedback:
          nextRoot < roots.length
            ? "Richtig. Nächster Grundton auf der Gitarre, dann wieder das Intervall."
            : "Folge fertig. Hake die Schritte ab.",
      }));
      return;
    }
    const target = scalePath[run.scaleIndex];
    if (!target || marker.string !== target.string || marker.fret !== target.fret) {
      setRun((state) => ({ ...state, feedback: "Nicht der nächste Ton der Lage." }));
      return;
    }
    const nextIndex = run.scaleIndex + 1;
    setRun((state) => ({
      ...state,
      scaleIndex: nextIndex,
      complete: nextIndex >= scalePath.length,
      feedback: nextIndex < scalePath.length ? "Richtig." : "Lage durch. Hake die Schritte ab.",
    }));
  };

  const markers = exerciseMarkers({
    active,
    baseMarkers: neckMarkers,
    run,
    walk,
    maxFret,
    labels,
    naming,
    keyPc,
    mode,
    selected,
    showIntervals,
    intervalName,
    lowFret: 0,
    highFret: maxFret,
  });

  const applyLage = (next: number | null, fromBoard = false) => {
    setPosition(next);
    setSelected(null);
    setRevealed([]);
    if (!fromBoard) setBoardReset((value) => value + 1);
    if (active?.kind === "scale" || active?.kind === "strings") {
      setRun((state) => ({
        ...state,
        scaleIndex: 0,
        fretIndex: 0,
        complete: false,
        feedback: null,
      }));
    }
  };

  const prompt = exercisePrompt({
    active,
    run,
    walk,
    roots,
    naming,
    mode,
    keyPc,
    scalePathLength: scalePath.length,
  });

  return (
    <>
      <PageHeader
        title="Griffbrett"
        lead="Skalen, Intervalle und Akkorde auf dem Hals. Die Übung startet direkt am Griffbrett."
        titleAction={
          <Segmented
            variant="switch"
            label="Ansicht"
            value={view}
            disabled={Boolean(active)}
            onChange={(next) => {
              setView(next);
              setSelected(null);
              setRevealed([]);
            }}
            options={[
              { value: "scales", label: "Skalen" },
              { value: "chords", label: "Akkorde" },
            ]}
          />
        }
      />
      <div
        data-testid="constraints"
        className="rounded-lg border border-border bg-card/80 px-3 py-2.5"
      >
        <div className="flex min-w-0 flex-wrap items-end gap-2">
          <CompactSelect
            className="w-[7.25rem]"
            label="Grundton"
            value={keyPc}
            onChange={changeRoot}
            options={Array.from({ length: 12 }, (_, pc) => ({
              value: pc,
              label: formatNote(keyFromPc(pc, view === "chords" ? "major" : mode).tonic, naming),
            }))}
          />
          {view === "chords" ? (
            <CompactSelect
              className="w-[11.5rem]"
              label="Akkordtyp"
              value={quality}
              onChange={setQuality}
              options={CHORD_QUALITY_IDS.map((id) => ({
                value: id,
                label: CHORD_QUALITIES[id].label,
              }))}
            />
          ) : (
            <>
              <CompactSelect
                className="w-[10.5rem]"
                label="Tonleiter"
                value={scale}
                disabled={Boolean(active)}
                onChange={(next) => {
                  setScale(next);
                  setMode(SCALES[next].family);
                }}
                options={SCALE_IDS.map((id) => ({ value: id, label: SCALES[id].label }))}
              />
              <CompactSelect
                className="w-60 max-w-full"
                label="Lage"
                groupLabel="Handpositionen (sichtbarer Ausschnitt)"
                value={position ?? -1}
                onChange={(next) => applyLage(next === -1 ? null : next)}
                options={[
                  ...positions.map((value) => ({
                    value,
                    label: lageOptionLabel(value, maxFret),
                  })),
                  { value: -1, label: lageOptionLabel(null, maxFret) },
                ]}
              />
              <CompactSelect
                className="w-[10.5rem]"
                label="Intervall"
                value={intervalName}
                disabled={Boolean(active)}
                onChange={(next) => {
                  setIntervalName(next);
                  setSelected(null);
                }}
                options={[
                  { value: "off", label: "Aus" },
                  ...INTERVAL_CHOICES.map((name) => ({
                    value: name,
                    label: INTERVAL_LABELS[name],
                  })),
                ]}
              />
            </>
          )}
        </div>
      </div>

      {view === "chords" ? (
        <Panel
          className="mt-4"
          title={chordSymbol(chordKey.tonic, quality, naming)}
          hint={`Töne: ${chordNotes(chordKey.tonic, quality)
            .map((note) => formatNote(note, naming))
            .join(" · ")}`}
        >
          {voicings.length > 0 ? (
            <div className="flex max-w-full gap-3 overflow-x-auto overscroll-x-contain pb-2">
              {voicings.map((voicing) => (
                <ChordDiagram
                  key={voicing.frets.join("-")}
                  voicing={voicing}
                  root={chordKey.tonic}
                  quality={quality}
                  name={chordSymbol(chordKey.tonic, quality, naming)}
                  caption={voicing.hasOpen ? "offen" : `${voicing.lowFret}. Bund`}
                  naming={naming}
                />
              ))}
            </div>
          ) : fallback ? (
            <div className="space-y-3">
              <p className="text-sm text-warning">
                {chordSymbol(chordKey.tonic, quality, naming)} ist bis Bund {maxFret} nicht
                vollständig greifbar. Angezeigt wird{" "}
                {chordSymbol(chordKey.tonic, fallback.quality, naming)}.
              </p>
              <ChordDiagram
                voicing={fallback.voicing}
                root={chordKey.tonic}
                quality={fallback.quality}
                name={chordSymbol(chordKey.tonic, fallback.quality, naming)}
                naming={naming}
              />
            </div>
          ) : (
            <StateMessage
              title="Kein spielbarer Griff"
              text="Erhöhe den höchsten Bund im Profil oder wähle einen anderen Akkord."
            />
          )}
        </Panel>
      ) : (
        <Panel
          className="mt-4"
          title={
            active ? active.title : `${formatNote(scaleKey.tonic, naming)} ${SCALES[scale].label}`
          }
        >
          {prompt && <p className="mb-3 text-sm font-medium">{prompt}</p>}
          {active?.hint && <p className="mb-3 text-sm text-muted-foreground">{active.hint}</p>}
          {run.feedback && active && <p className="mb-3 text-sm text-primary">{run.feedback}</p>}
          {showIntervals && (
            <p className="mb-3 text-sm text-muted-foreground">
              {selected
                ? `Ausgewählt: ${formatNote(keyFromPc(pcAt(selected.string, selected.fret), mode).tonic, naming)}. Gesucht wird ${intervalLabel}.`
                : "Tippe einen Ton an, um Intervalle in Reichweite zu sehen."}
            </p>
          )}
          <Fretboard
            markers={markers}
            lowFret={lageWindow(position, maxFret)[0]}
            highFret={lageWindow(position, maxFret)[1]}
            maxFret={maxFret}
            naming={naming}
            selected={selected}
            showLabels={labels !== "off"}
            revealed={revealed}
            pickAny={Boolean(active) || showIntervals}
            interactive
            resetKey={boardReset}
            allowWholeLage
            onLageChange={(next) => {
              if (next !== position) applyLage(next, true);
            }}
            onSelect={onBoardClick}
            label="Griffbrett zum Üben"
          />
          <div className="mt-3 flex flex-wrap items-end gap-4">
            <FretboardLegend withPlayed={false} withTarget={Boolean(active) || showIntervals} />
            <CompactSelect
              className="w-[8.5rem]"
              label="Anzeige"
              value={labels}
              onChange={setLabels}
              options={[
                { value: "off", label: "Aus" },
                { value: "notes", label: "Notenname" },
                { value: "degrees", label: "Stufe zum Grundton" },
              ]}
            />
          </div>
          {active && (
            <Button variant="secondary" className="mt-4 h-11" onClick={() => setActive(null)}>
              Übung beenden
            </Button>
          )}
        </Panel>
      )}

      <Panel className="mt-4" title="Übungen">
        {activeCatalog.length === 0 ? (
          <StateMessage
            title={view === "chords" ? "Noch keine Akkordübungen" : "Noch keine Griffbrettübungen"}
            text={
              view === "chords"
                ? "Für Akkorde sind noch keine Übungen hinterlegt. Die Griffe kannst du oben nachschlagen."
                : "Für Skalen sind gerade keine Übungen hinterlegt."
            }
          />
        ) : (
          <ol className="grid gap-3 lg:grid-cols-2">
            {visible.map((exercise) => (
              <FretboardExerciseCard
                key={exercise.id}
                exercise={exercise}
                done={completedSet.has(exercise.id)}
                highlighted={nextExercise?.id === exercise.id}
                active={active?.id === exercise.id}
                onStart={() => startExercise(exercise)}
                onDone={() => markDone(exercise)}
              />
            ))}
          </ol>
        )}
      </Panel>

      {activeCatalog.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-2 pb-6">
          <Button variant="secondary" className="h-11" onClick={() => setAllOpen(true)}>
            Alle Übungen
          </Button>
        </div>
      )}

      <Dialog open={allOpen} onOpenChange={setAllOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Alle Übungen</DialogTitle>
            <DialogDescription>
              Übersicht nach Level. Starte eine Übung, danach hakst du die Schritte ab.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-2">
            {activeCatalog.map((exercise) => (
              <li
                key={exercise.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {exercise.level} · {exercise.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {completedSet.has(exercise.id)
                      ? "Geschafft"
                      : nextExercise?.id === exercise.id
                        ? "Als Nächstes"
                        : "Offen"}
                  </p>
                </div>
                <Button
                  className="h-10 shrink-0"
                  variant={active?.id === exercise.id ? "secondary" : "default"}
                  onClick={() => startExercise(exercise)}
                >
                  {active?.id === exercise.id ? "Läuft" : "Starten"}
                </Button>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}

function exerciseMarkers({
  active,
  baseMarkers,
  run,
  walk,
  maxFret,
  labels,
  naming,
  keyPc,
  mode,
  selected,
  showIntervals,
  intervalName,
  lowFret,
  highFret,
}: {
  active: FretboardExercise | null;
  baseMarkers: FretMarker[];
  run: RunState;
  walk: number[];
  maxFret: number;
  labels: LabelChoice;
  naming: Naming;
  keyPc: number;
  mode: Mode;
  selected: { string: number; fret: number } | null;
  showIntervals: boolean;
  intervalName: IntervalChoice;
  lowFret: number;
  highFret: number;
}): FretMarker[] {
  const labelFor = (pc: number) =>
    labels === "degrees"
      ? intervalFromSemitones(pc - keyPc)
      : formatNote(keyFromPc(pc, mode).tonic, naming);
  const allPositions = (): FretMarker[] => {
    const markers: FretMarker[] = [];
    for (let string = 0; string < STRING_COUNT; string++) {
      for (let fret = lowFret; fret <= highFret; fret++) {
        const pc = pcAt(string, fret);
        markers.push({
          string,
          fret,
          midi: pitchAt(string, fret),
          label: labelFor(pc),
          kind: pc === keyPc ? "root" : "scale",
          played: false,
          target: false,
        });
      }
    }
    return markers;
  };

  if (active?.kind === "strings") {
    const fret = walk[run.fretIndex] ?? 0;
    return Array.from({ length: highFret - lowFret + 1 }, (_, index) => {
      const current = lowFret + index;
      const pc = pcAt(run.stringIndex, current);
      return {
        string: run.stringIndex,
        fret: current,
        midi: pitchAt(run.stringIndex, current),
        label: labelFor(pc),
        kind: current === fret ? "root" : "scale",
        played: false,
        target: !run.complete && current === fret,
      };
    });
  }

  if (active?.kind === "random" || active?.kind === "intervals") {
    return allPositions();
  }

  if (active?.kind === "scale") {
    const target = [...baseMarkers].sort((a, b) => a.midi - b.midi || a.string - b.string)[
      run.scaleIndex
    ];
    return baseMarkers.map((marker) => ({
      ...marker,
      target: Boolean(target && marker.string === target.string && marker.fret === target.fret),
    }));
  }

  if (!showIntervals || !selected || intervalName === "off") return baseMarkers;
  const targets = intervalTargets(selected, interval(intervalName).semitones, maxFret).filter(
    (target) => target.fret >= lowFret && target.fret <= highFret,
  );
  const marked = baseMarkers.map((marker) => ({
    ...marker,
    target: targets.some(
      (target) => target.string === marker.string && target.fret === marker.fret,
    ),
  }));
  const extra = targets
    .filter(
      (target) =>
        !marked.some((marker) => marker.string === target.string && marker.fret === target.fret),
    )
    .map((target) => ({
      string: target.string,
      fret: target.fret,
      midi: target.midi,
      label: intervalName,
      kind: "scale" as const,
      played: false,
      target: true,
    }));
  return [...marked, ...extra];
}

function exercisePrompt({
  active,
  run,
  walk,
  roots,
  naming,
  mode,
  keyPc,
  scalePathLength,
}: {
  active: FretboardExercise | null;
  run: RunState;
  walk: number[];
  roots: number[];
  naming: Naming;
  mode: Mode;
  keyPc: number;
  scalePathLength: number;
}): string | null {
  if (!active) return null;
  const note = (pc: number) => formatNote(keyFromPc(pc, mode).tonic, naming);
  if (active.kind === "strings") {
    const fret = walk[run.fretIndex] ?? 0;
    return `Saite ${stringName(run.stringIndex, naming)}, Bund ${fret}. Benenne den Ton laut und klicke ihn an.`;
  }
  if (active.kind === "random") {
    return `Spiele und klicke: ${note(run.randomPc)}.`;
  }
  if (active.kind === "chord_builder") {
    return "Spiele den Akkord auf der Gitarre und hake die Schritte ab.";
  }
  if (active.kind === "intervals") {
    const root = roots[run.rootIndex] ?? keyPc;
    const again = run.found.length > 0 ? " noch einmal, an einer anderen Stelle" : "";
    return `Spiele den Grundton ${note(root)} auf der Gitarre. Klicke die ${exerciseIntervalLabel(active)}${again}.`;
  }
  return run.scaleIndex < scalePathLength
    ? "Klicke den nächsten Ton der Lage und spiele ihn."
    : "Lage durch. Hake die Schritte ab.";
}
