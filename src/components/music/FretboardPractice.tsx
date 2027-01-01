import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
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
  Panel,
  SETTINGS_BAR,
  SETTINGS_ROW,
  StateMessage,
} from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { FretboardExerciseCard } from "@/components/music/FretboardExerciseCard";
import { BoardPracticeTabs } from "@/components/music/PracticeTabs";
import { OwnProgressionEditor } from "@/components/music/OwnProgressionEditor";
import { UserBuilderDock } from "@/components/music/UserBuilderDock";
import { exerciseBuilder } from "@/lib/builder-practice";
import { useGuitar } from "@/hooks/use-guitar";
import { useHydrated } from "@/hooks/use-hydrated";
import { useIsMobile } from "@/hooks/use-mobile";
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
  exerciseHidesNoteLabels,
  type FretboardExercise,
} from "@/lib/fretboard-exercises";
import { bundledExercises } from "@/lib/bundled-exercises";
import {
  contentFromDraft,
  ownPracticeSearch,
  sequenceKey,
  type OwnSequenceDraft,
} from "@/lib/own-progression";
import { progressionChordLine } from "@/lib/progressions";
import { loadSavedCompositions, type SavedComposition } from "@/lib/saved-compositions";
import { persistProgression } from "@/lib/saved-progressions";
import { currentPathWithSearch, rememberReturnTo } from "@/lib/session";
import { authUserQuery, exercisesQuery, templatesQuery } from "@/lib/data";
import { bundledTemplates } from "@/lib/bundled-templates";
import { fretboardExercisesFromCatalog, isGuidedFretboardKind } from "@/lib/exercise-catalog";
import { type Playback, startPlayback } from "@/music/audio/engine";
import {
  CHORD_QUALITIES,
  INTERVAL_LABELS,
  INTERVAL_NAMES,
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
  isSpecialChordQuality,
  isSpecialScale,
  keyFromPc,
  keyId,
  mod,
  visibleChordQualityIds,
  visibleScaleIds,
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
import { CHORD_TAB_HINT, chordPracticeTab, scalePracticeTab } from "@/music/guitar/practice-tabs";
import { lageOptionLabel, lageWindow } from "@/lib/neck-view";
import { intervalTargets, scaleMarkers, type FretMarker } from "@/music/guitar/tab";

export type BoardView = "scales" | "chords";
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
const INTERVAL_CHOICES = [...INTERVAL_NAMES]
  .filter((name) => interval(name).number <= 9)
  .sort(
    (left, right) =>
      interval(left).semitones - interval(right).semitones ||
      interval(left).number - interval(right).number,
  );

/** Scale and chord sections of the practice page. */
export function FretboardPractice({
  view,
  onView,
}: {
  view: BoardView;
  onView: (view: BoardView) => void;
}) {
  const { naming, maxFret, showSpecialModes, guitarType } = useGuitar();
  const compactLage = useIsMobile();
  const scaleChoices = visibleScaleIds(showSpecialModes);
  const chordChoices = visibleChordQualityIds(showSpecialModes);
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const { data: user, isPending: authQueryPending } = useQuery(authUserQuery);
  const authPending = !hydrated || authQueryPending;
  const { data: exerciseRows } = useQuery({
    ...exercisesQuery,
    placeholderData: bundledExercises(),
  });
  const { data: templates } = useQuery({
    ...templatesQuery,
    placeholderData: bundledTemplates(),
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
  const [mode, setMode] = useState<Mode>("minor");
  const [keyPc, setKeyPc] = useState(4);
  const [scale, setScale] = useState<ScaleId>("naturalMinor");
  const [quality, setQuality] = useState<ChordQuality>("maj");
  const [position, setPosition] = useState<number | null>(0);
  const [selected, setSelected] = useState<{ string: number; fret: number } | null>(null);
  const [intervalName, setIntervalName] = useState<IntervalChoice>("off");
  const [active, setActive] = useState<FretboardExercise | null>(null);
  const [run, setRun] = useState<RunState>(EMPTY_RUN);
  const [completed, setCompleted] = useState<string[]>([]);
  const [progressReady, setProgressReady] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const [sequenceOpen, setSequenceOpen] = useState(false);
  const [sequenceBusy, setSequenceBusy] = useState(false);
  const [savedChords, setSavedChords] = useState<SavedComposition[]>([]);
  const [boardReset, setBoardReset] = useState(0);
  const playbackRef = useRef<Playback | null>(null);

  const [shownView, setShownView] = useState(view);
  if (shownView !== view) {
    setShownView(view);
    setSelected(null);
    if (active && viewOf(active) !== view) setActive(null);
  }

  const userId = user?.id ?? null;
  useEffect(() => {
    if (authPending) return;
    let cancelled = false;
    setProgressReady(false);
    void loadCompletedFretboardExercises(userId).then((ids) => {
      if (cancelled) return;
      setCompleted(ids);
      setProgressReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, authPending]);

  useEffect(() => {
    if (!showSpecialModes && isSpecialScale(scale)) {
      setScale("naturalMinor");
      setMode("minor");
    }
    if (!showSpecialModes && isSpecialChordQuality(quality)) setQuality("maj");
  }, [showSpecialModes, scale, quality]);

  useEffect(() => {
    playbackRef.current?.stop();
    playbackRef.current = null;
    if (!active?.metronome) return;
    let cancelled = false;
    void startPlayback({
      events: [],
      totalBeats: 4,
      bpm: 80,
      meter: "4/4",
      countInBars: 0,
      metronome: true,
      loop: true,
    })
      .then((playback) => {
        if (cancelled) playback.stop();
        else playbackRef.current = playback;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      playbackRef.current?.stop();
      playbackRef.current = null;
    };
  }, [active?.id, active?.metronome]);

  const scaleKey = keyFromPc(keyPc, mode);
  const chordKey = keyFromPc(keyPc, "major");
  const positions = availablePositions(maxFret);
  const completedSet = useMemo(() => new Set(completed), [completed]);
  const fullCatalog = view === "chords" ? chordCatalog : catalog;
  // Like chord-progression exercises, guests only get exercises marked free.
  const activeCatalog = user ? fullCatalog : fullCatalog.filter((exercise) => exercise.is_free);
  const practiceReady = !authPending && progressReady;
  const lockedCount = practiceReady ? fullCatalog.length - activeCatalog.length : 0;
  const visible = practiceReady ? fretboardExercisePair(activeCatalog, completedSet) : [];
  const nextExercise = nextFretboardExercise(activeCatalog, completedSet);
  const baseMarkers = useMemo(
    () => scaleMarkers(scaleKey, scale, { labels: "notes", naming, maxFret, position }),
    [scaleKey, scale, naming, maxFret, position],
  );
  const neckMarkers = useMemo(
    () => scaleMarkers(scaleKey, scale, { labels: "notes", naming, maxFret, position: null }),
    [scaleKey, scale, naming, maxFret],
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
  const linkedBuilder = active
    ? exerciseBuilder(templates ?? bundledTemplates(), active.kind, active.templateId)
    : { melody: null, chord: null };
  const displayedVoicings = useMemo(
    () => (voicings.length > 0 ? voicings : fallback ? [fallback.voicing] : []),
    [voicings, fallback],
  );
  const practiceTab = useMemo(() => {
    const setup = { maxFret, position: position ?? 0 };
    if (view === "chords") {
      return chordPracticeTab({
        key: chordKey,
        quality: fallback && voicings.length === 0 ? fallback.quality : quality,
        voicings: displayedVoicings,
        setup,
        kind: active?.kind ?? null,
      });
    }
    return scalePracticeTab({
      key: scaleKey,
      scale,
      setup,
      wholeNeck: position === null,
      kind: active?.kind ?? null,
      melody: linkedBuilder.melody,
      bars: active?.bars ?? 1,
    });
  }, [
    view,
    chordKey,
    quality,
    fallback,
    voicings.length,
    displayedVoicings,
    maxFret,
    position,
    active?.kind,
    active?.bars,
    linkedBuilder.melody,
    scaleKey,
    scale,
  ]);

  const startExercise = (exercise: FretboardExercise) => {
    setActive(exercise);
    if (viewOf(exercise) !== view) onView(viewOf(exercise));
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
    if (exercise.chordQuality) setQuality(exercise.chordQuality);
    setRun({
      ...EMPTY_RUN,
      randomPc: nextRandomPc(null),
      feedback: null,
    });
    setAllOpen(false);
  };

  const markDone = (exercise: FretboardExercise) => {
    const next = [...new Set([...completed, exercise.id])];
    setCompleted(next);
    void persistCompletedFretboardExercises(user?.id ?? null, next);
    if (active?.id === exercise.id) setActive(null);
  };

  const changeRoot = (next: number) => {
    setKeyPc(next);
    setSelected(null);
    if (active && active.kind !== "strings") {
      setRun((state) => ({
        ...EMPTY_RUN,
        randomPc: active.kind === "random" ? state.randomPc : nextRandomPc(null),
        feedback: null,
      }));
    }
  };

  const onBoardClick = (marker: { string: number; fret: number; midi: number }) => {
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
    if (active.kind === "chord_builder" || isGuidedFretboardKind(active.kind)) {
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
      <div data-testid="constraints" className={SETTINGS_BAR}>
        <div className={SETTINGS_ROW}>
          <CompactSelect
            toolbar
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
              toolbar
              label="Akkordtyp"
              value={quality}
              onChange={setQuality}
              options={chordChoices.map((id) => ({
                value: id,
                label: CHORD_QUALITIES[id].label,
              }))}
            />
          ) : (
            <>
              <CompactSelect
                toolbar
                label="Tonleiter"
                value={scale}
                disabled={Boolean(active)}
                onChange={(next) => {
                  setScale(next);
                  setMode(SCALES[next].family);
                }}
                options={scaleChoices.map((id) => ({ value: id, label: SCALES[id].label }))}
              />
              <CompactSelect
                toolbar
                label="Lage"
                groupLabel="Handpositionen (sichtbarer Ausschnitt)"
                value={position ?? -1}
                onChange={(next) => applyLage(next === -1 ? null : next)}
                options={[
                  ...positions.map((value) => ({
                    value,
                    label: lageOptionLabel(value, maxFret, compactLage),
                  })),
                  { value: -1, label: lageOptionLabel(null, maxFret, compactLage) },
                ]}
              />
              <CompactSelect
                toolbar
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
          className="mt-2 min-w-0 p-3 sm:p-4"
          title={chordSymbol(chordKey.tonic, quality, naming)}
          hint={`Töne: ${chordNotes(chordKey.tonic, quality)
            .map((note) => formatNote(note, naming))
            .join(" · ")}`}
        >
          <div className="mb-3">
            <Button
              type="button"
              variant="secondary"
              className="h-11"
              onClick={() => {
                setSavedChords(loadSavedCompositions(user?.id));
                setSequenceOpen(true);
              }}
            >
              Akkordfolge bauen
            </Button>
          </div>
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
          <p className="mt-3 text-xs text-muted-foreground">{CHORD_TAB_HINT}</p>
          <div className="mt-3">
            <BoardPracticeTabs tab={practiceTab} naming={naming} />
          </div>
          {active && viewOf(active) === "chords" && (
            <div className="mt-4">
              {prompt && <p className="mb-3 text-sm font-medium">{prompt}</p>}
              <UserBuilderDock
                {...exerciseBuilder(
                  templates ?? bundledTemplates(),
                  active.kind,
                  active.templateId,
                )}
                naming={naming}
                maxFret={maxFret}
                guitarType={guitarType}
                mode={mode}
              />
              <Button variant="secondary" className="mt-4 h-11" onClick={() => setActive(null)}>
                Übung beenden
              </Button>
            </div>
          )}
        </Panel>
      ) : (
        <Panel
          className="mt-2 min-w-0 p-3 sm:p-4"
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
            pickAny={Boolean(active) || showIntervals}
            showLabels={!exerciseHidesNoteLabels(active)}
            interactive
            resetKey={boardReset}
            allowWholeLage
            onLageChange={(next) => {
              if (next !== position) applyLage(next, true);
            }}
            onSelect={onBoardClick}
            label="Griffbrett zum Üben"
          />
          <div className="mt-3">
            <FretboardLegend scaleOnly withTarget={Boolean(active) || showIntervals} />
          </div>
          <div className="mt-3">
            <BoardPracticeTabs tab={practiceTab} naming={naming} />
          </div>
          {active && (
            <>
              <UserBuilderDock
                {...exerciseBuilder(
                  templates ?? bundledTemplates(),
                  active.kind,
                  active.templateId,
                )}
                naming={naming}
                maxFret={maxFret}
                guitarType={guitarType}
                mode={mode}
              />
              <Button variant="secondary" className="mt-4 h-11" onClick={() => setActive(null)}>
                Übung beenden
              </Button>
            </>
          )}
        </Panel>
      )}

      <Panel className="mt-2" title="Übungen">
        {!practiceReady ? (
          <p className="text-sm text-muted-foreground">Übungen werden geladen …</p>
        ) : lockedCount > 0 && activeCatalog.length === 0 ? null : activeCatalog.length === 0 ? (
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
        {lockedCount > 0 && (
          <div
            className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${activeCatalog.length > 0 ? "mt-4" : ""}`}
          >
            <p className="text-sm text-muted-foreground">
              {activeCatalog.length > 0
                ? `Melde dich an, um ${lockedCount === 1 ? "eine weitere Übung" : `${lockedCount} weitere Übungen`} freizuschalten.`
                : "Melde dich an, um die Übungen zu starten und deinen Fortschritt zu speichern."}
            </p>
            <Button
              variant="secondary"
              className="h-11 shrink-0"
              onClick={() => {
                const next = currentPathWithSearch();
                rememberReturnTo(next);
                void navigate({ to: "/auth", search: { next } });
              }}
            >
              Für Übungen anmelden
            </Button>
          </div>
        )}
      </Panel>

      {practiceReady && activeCatalog.length > 0 && (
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

      <Dialog open={sequenceOpen} onOpenChange={setSequenceOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Akkordfolge bauen</DialogTitle>
            <DialogDescription>
              Setze Akkorde auf die Platzhalter. Höchstens zwölf Akkorde, die Taktzahl folgt der
              Dauer.
            </DialogDescription>
          </DialogHeader>
          <OwnProgressionEditor
            naming={naming}
            maxFret={maxFret}
            guitarType={guitarType}
            showSpecialModes={showSpecialModes}
            savedChords={savedChords}
            busy={sequenceBusy}
            onSave={async (draft: OwnSequenceDraft) => {
              const content = contentFromDraft(draft);
              if (!content) return;
              const key = sequenceKey(draft.tonicPc, draft.mode);
              setSequenceBusy(true);
              try {
                await persistProgression(user?.id, {
                  title: draft.title.trim() || progressionChordLine(content, key, naming),
                  content,
                  keyId: keyId(key),
                });
              } finally {
                setSequenceBusy(false);
              }
            }}
            onOpen={(draft: OwnSequenceDraft) => {
              const content = contentFromDraft(draft);
              if (!content) return;
              const key = sequenceKey(draft.tonicPc, draft.mode);
              setSequenceOpen(false);
              void navigate({ to: "/", search: ownPracticeSearch(content, key, draft.meter) });
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function viewOf(exercise: FretboardExercise): BoardView {
  if (exercise.kind === "chord_builder" || exercise.kind === "rhythm") return "chords";
  if (exercise.kind === "arpeggio" && exercise.chordQuality) return "chords";
  return "scales";
}

function exerciseMarkers({
  active,
  baseMarkers,
  run,
  walk,
  maxFret,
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
  naming: Naming;
  keyPc: number;
  mode: Mode;
  selected: { string: number; fret: number } | null;
  showIntervals: boolean;
  intervalName: IntervalChoice;
  lowFret: number;
  highFret: number;
}): FretMarker[] {
  const labelFor = (pc: number) => formatNote(keyFromPc(pc, mode).tonic, naming);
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

  if (active && isGuidedFretboardKind(active.kind) && viewOf(active) === "scales") {
    return baseMarkers;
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
      label: labelFor(mod(target.midi, 12)),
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
  if (active.kind === "chord_builder" || isGuidedFretboardKind(active.kind)) {
    return "Spiele die Übung auf der Gitarre und hake die Schritte ab.";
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
