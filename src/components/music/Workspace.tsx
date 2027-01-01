import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { AllProgressions } from "@/components/music/AllProgressions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@/components/ui/select";
import {
  CompactSelect,
  LevelRing,
  Panel,
  SELECT_FIT,
  SETTINGS_BAR,
  SETTINGS_LABEL,
  SETTINGS_ROW,
  Segmented,
  StateMessage,
} from "@/components/music/controls";
import { FretboardBox } from "@/components/music/FretboardBox";
import { PracticePlayer, type PlayerSettings } from "@/components/music/PracticePlayer";
import { PracticeTabs } from "@/components/music/PracticeTabs";
import { UserBuilderDock } from "@/components/music/UserBuilderDock";
import { exerciseBuilder } from "@/lib/builder-practice";
import { APP_LEAD } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import { useHydrated } from "@/hooks/use-hydrated";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { uiBeatChanged } from "@/lib/tab-scroll";
import { DEFAULT_KEY_ID, DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import {
  authUserQuery,
  bumpSkillStat,
  errorMessage,
  exercisesQuery,
  optionalProfileQuery,
  profileLoopSettings,
  templatesQuery,
} from "@/lib/data";
import {
  nextOpenExercise,
  practiceExercisePair,
  practiceExercisePool,
  rankExercises,
  loadCompletedExercises,
  persistCompletedExercises,
  type RankedExercise,
} from "@/lib/exercises";
import {
  DEFAULT_FRETBOARD_LAYERS,
  filterFretMarkers,
  type FretboardLayers,
} from "@/lib/fretboard-layers";
import {
  progressionChordLine,
  progressionClosedLabel,
  progressionOptionLabel,
} from "@/lib/progressions";
import {
  contentWithChordEdits,
  findSavedProgression,
  loadSavedProgressions,
  persistDeleteProgression,
  persistProgression,
  persistUpdateProgression,
  type SavedProgression,
} from "@/lib/saved-progressions";
import { useIsMobile } from "@/hooks/use-mobile";
import { lageOptionLabel, lageWindow } from "@/lib/neck-view";
import { readLoopSettings } from "@/lib/loop-settings";
import { progressionTemplates } from "@/lib/templates";
import {
  decodeOverrides,
  decodeProgression,
  decodeRootOverrides,
  encodeOverrides,
  encodeProgression,
  encodeRootOverrides,
} from "@/lib/workspace-params";
import type { WorkspaceSearch } from "@/lib/workspace-search";
import {
  type Variant,
  VARIANTS,
  clampBpm,
  isOwnProgression,
  realizedChordSymbol,
  romanNumeral,
} from "@/music/core/progression";
import {
  CHORD_QUALITIES,
  type ChordQuality,
  type IntervalName,
  visibleChordQualityIds,
  type ChordToneRole,
  allKeys,
  formatKey,
  isChordQuality,
  isIntervalName,
  keyFromPc,
  keyId,
  notePc,
  parseKeyId,
} from "@/music/core/theory";
import { availablePositions, clampPosition } from "@/music/guitar/fretboard";
import { DEFAULT_POSITION, realizeProgression } from "@/music/guitar/realize";
import { progressionPracticeTabs } from "@/music/guitar/practice-tabs";
import { chordFocus } from "@/music/guitar/tab";

const ROLE_LABEL: Record<ChordToneRole, string> = {
  root: "Grundton",
  third: "Terz",
  fifth: "Quinte",
  seventh: "Septime",
};

function targetToneCaption(role: ChordToneRole, intervalName: string): string {
  if (role === "third" && intervalName === "4") return "Quarte";
  if (role === "third" && intervalName === "2") return "Sekunde";
  if (role === "third" && intervalName === "b3") return "kleine Terz";
  if (role === "seventh" && intervalName === "6") return "Sexte";
  return ROLE_LABEL[role];
}

export function Workspace({
  search,
  onSearch,
}: {
  search: WorkspaceSearch;
  onSearch: (patch: Partial<WorkspaceSearch>) => void;
}) {
  const { data: templates } = useSuspenseQuery(templatesQuery);
  const { data: exercises } = useSuspenseQuery(exercisesQuery);
  const hydrated = useHydrated();
  const { data: user, isPending: authQueryPending } = useQuery(authUserQuery);
  const authPending = !hydrated || authQueryPending;
  const { data: profile } = useQuery(optionalProfileQuery);
  const signedIn = hydrated && Boolean(user);
  const compactLage = useIsMobile();
  const { guitarType, maxFret, naming, showSpecialModes } = useGuitar(undefined, search.f);
  const chordQualities = visibleChordQualityIds(showSpecialModes);
  const [progressReady, setProgressReady] = useState(false);

  const progressions = progressionTemplates(templates);
  const defaultTemplate =
    progressions.find((entry) => entry.template.id === DEFAULT_PROGRESSION_ID) ?? progressions[0];
  const template = search.t
    ? progressions.find((entry) => entry.template.id === search.t)
    : defaultTemplate;
  const content =
    decodeProgression(search.c) ?? template?.content ?? defaultTemplate?.content ?? null;
  const ranked = rankExercises(exercises);

  const [selectedSegment, setSelectedSegment] = useState(0);
  const [beat, setBeat] = useState<number | null>(null);
  const [layers, setLayers] = useState<FretboardLayers>(DEFAULT_FRETBOARD_LAYERS);
  const [activeExercise, setActiveExercise] = useState<RankedExercise | null>(null);
  const splitPracticeTab = Boolean(activeExercise) && !compactLage;
  const boardSectionRef = useRef<HTMLElement>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const [allExercisesOpen, setAllExercisesOpen] = useState(false);
  const [boardReset, setBoardReset] = useState(0);
  const [savedProgressions, setSavedProgressions] = useState<SavedProgression[]>([]);
  const [editChord, setEditChord] = useState<number | null>(null);
  const [player, setPlayer] = useState<PlayerSettings>({
    bpm: clampBpm(search.bpm ?? 90),
    meter: search.m ?? (content?.own && content.meter ? content.meter : "4/4"),
    barsPerChord: 1,
    countInBars: 1,
    beat: false,
    chords: true,
  });
  const [hintOpen, setHintOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (authPending) return;
    if (signedIn) {
      setHintOpen(false);
      return;
    }
    if (typeof localStorage === "undefined") return;
    if (!localStorage.getItem("gitarhub.firstUseHintSeen")) setHintOpen(true);
  }, [signedIn, authPending]);

  useEffect(() => {
    if (authPending) return;
    let cancelled = false;
    setProgressReady(false);
    void loadCompletedExercises(user?.id ?? null).then((ids) => {
      if (cancelled) return;
      setCompleted(ids);
      setProgressReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, authPending]);

  useEffect(() => {
    void loadSavedProgressions(user?.id).then(setSavedProgressions);
  }, [user?.id]);

  useEffect(() => {
    const next = search.m ?? (content?.own ? content.meter : undefined);
    if (!next) return;
    setPlayer((state) => (state.meter === next ? state : { ...state, meter: next }));
  }, [search.m, content?.own, content?.meter]);

  useEffect(() => {
    if (signedIn && !profile) return;
    const loop = signedIn ? profileLoopSettings(profile) : readLoopSettings("guest");
    setPlayer((state) => ({
      ...state,
      barsPerChord: search.len === 2 ? 2 : loop.barsPerChord,
      countInBars: loop.countInBars,
      beat: loop.beat,
      chords: loop.chords,
    }));
  }, [signedIn, profile, search.len]);

  const mode = content?.mode ?? "minor";
  const parsedKey = parseKeyId(search.k ?? (search.t || search.c ? undefined : DEFAULT_KEY_ID));
  const key = parsedKey
    ? keyFromPc(notePc(parsedKey.tonic), mode)
    : keyFromPc(mode === "major" ? 0 : 9, mode);
  const ownSequence = isOwnProgression(content);
  const variant: Variant = ownSequence ? "basis" : (search.v ?? "basis");
  const wholeBoard = search.p === -1;
  const position = clampPosition(
    wholeBoard
      ? DEFAULT_POSITION[variant][guitarType]
      : (search.p ?? DEFAULT_POSITION[variant][guitarType]),
    maxFret,
  );
  const overrides = useMemo(() => decodeOverrides(search.ov), [search.ov]);
  const rootOverrides = useMemo(() => decodeRootOverrides(search.rt), [search.rt]);
  const completedSet = useMemo(() => new Set(completed), [completed]);
  const exercisePool = practiceExercisePool(ranked, signedIn);
  const visibleExercises = practiceExercisePair(exercisePool, completedSet);
  const nextExercise = nextOpenExercise(exercisePool, completedSet, true);
  const practiceReady = !authPending && progressReady;

  const realizedContent = useMemo(() => {
    if (!content) return null;
    if (!ownSequence) return content;
    if (Object.keys(overrides).length === 0 && Object.keys(rootOverrides).length === 0) {
      return content;
    }
    return {
      ...content,
      chords: content.chords.map((chord, index) => {
        if (overrides[index] === undefined && rootOverrides[index] === undefined) return chord;
        const next = { ...chord };
        delete next.frets;
        return next;
      }),
    };
  }, [content, ownSequence, overrides, rootOverrides]);

  const piece = useMemo(
    () =>
      realizedContent
        ? realizeProgression(realizedContent, key, {
            variant,
            meter: player.meter,
            barsPerChord: ownSequence ? 1 : player.barsPerChord,
            overrides,
            rootOverrides,
            maxFret,
            position: ownSequence ? 0 : position,
          })
        : null,
    // key is derived from its id
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      realizedContent && encodeProgression(realizedContent),
      keyId(key),
      variant,
      player.meter,
      player.barsPerChord,
      overrides,
      rootOverrides,
      maxFret,
      position,
      ownSequence,
    ],
  );

  const melodyContent = useMemo(() => {
    if (!activeExercise) return null;
    if (activeExercise.kind !== "lick" && activeExercise.kind !== "solo") return null;
    return exerciseBuilder(templates, activeExercise.kind, activeExercise.content.templateId)
      .melody;
  }, [activeExercise, templates]);

  const practiceTabs = useMemo(
    () =>
      progressionPracticeTabs({
        backing: piece,
        melody: melodyContent,
        key,
        setup: { maxFret, position },
        exercise: activeExercise,
        wholeNeck: wholeBoard,
      }),
    // key is derived from its id
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [piece, melodyContent, keyId(key), maxFret, position, activeExercise, wholeBoard],
  );

  const activeTarget = activeExercise?.kind === "target_note" ? activeExercise : undefined;
  const targetRole: ChordToneRole = activeTarget?.content.tone ?? "third";
  const focusTable = useMemo(
    () =>
      piece
        ? piece.segments.map((_, index) =>
            chordFocus(piece, index, {
              labels: "notes",
              naming,
              targetRole,
              fullNeck: true,
            }),
          )
        : [],
    [piece, naming, targetRole],
  );
  const playingSegment =
    !piece || beat === null
      ? null
      : piece.segments.find((s) => beat >= s.start && beat < s.start + s.duration);
  const focusIndex = piece
    ? playingSegment
      ? playingSegment.index
      : Math.min(selectedSegment, piece.segments.length - 1)
    : 0;
  const nextSegment = piece
    ? (piece.segments.find(
        (segment) =>
          segment.index > focusIndex &&
          segment.chordIndex !== piece.segments[focusIndex]?.chordIndex,
      ) ??
      piece.segments.find(
        (segment) => segment.chordIndex !== piece.segments[focusIndex]?.chordIndex,
      ))
    : undefined;
  const fretMarkers = useMemo(() => {
    const focus = focusTable[focusIndex];
    if (!focus) return [];
    return filterFretMarkers(focus.markers, {
      ...layers,
      target: layers.target && Boolean(activeTarget),
    });
  }, [focusTable, focusIndex, layers, activeTarget]);
  const diagrams = useMemo(
    () =>
      piece
        ? piece.segments.map((segment) => {
            const chordName = realizedChordSymbol(segment.chord, segment.resolved, naming);
            return {
              segment,
              caption: romanNumeral(segment.chord, mode),
              editLabel: `${chordName} anpassen`,
              onEdit: () => setEditChord(segment.chordIndex),
            };
          })
        : [],
    [piece, naming, mode],
  );

  const openSaved = findSavedProgression(savedProgressions, search.c);
  const overview = (
    <AllProgressions
      open={search.alle === 1}
      onOpenChange={(open) => onSearch({ alle: open ? 1 : undefined })}
      saved={savedProgressions}
      naming={naming}
      maxFret={maxFret}
      showSpecialModes={showSpecialModes}
      onSaved={async () => {
        setSavedProgressions(await loadSavedProgressions(user?.id));
      }}
      onEdit={async (entry, patch) => {
        const updated = await persistUpdateProgression(user?.id, entry.id, patch);
        setSavedProgressions(await loadSavedProgressions(user?.id));
        if (openSaved?.id === entry.id) {
          onSearch({
            t: undefined,
            c: encodeProgression(updated.content),
            k: updated.keyId,
            ov: undefined,
            rt: undefined,
          });
        }
      }}
      onDelete={async (entry) => {
        await persistDeleteProgression(user?.id, entry.id);
        setSavedProgressions(await loadSavedProgressions(user?.id));
        if (openSaved?.id === entry.id) {
          onSearch({ t: undefined, c: undefined, k: undefined, ov: undefined, rt: undefined });
        }
      }}
      onPick={(choice) => {
        setSelectedSegment(0);
        setBoardReset((value) => value + 1);
        onSearch({
          t: undefined,
          c: undefined,
          k: undefined,
          v: undefined,
          p: undefined,
          ov: undefined,
          rt: undefined,
          alle: undefined,
          m: undefined,
          ...choice,
        });
      }}
    />
  );
  const overviewButton = (
    <Button variant="secondary" className="h-11" onClick={() => onSearch({ alle: 1 })}>
      Alle Akkordfolgen
    </Button>
  );

  if (!content || !piece) {
    return (
      <>
        <StateMessage
          title="Diese Akkordfolge gibt es nicht"
          text="Wähle eine Vorlage aus der Übersicht."
        >
          {overviewButton}
        </StateMessage>
        {overview}
      </>
    );
  }

  const focus = focusTable[focusIndex] ?? focusTable[0]!;
  const positions = availablePositions(maxFret);
  const [boardLow, boardHigh] = lageWindow(wholeBoard ? null : position, maxFret);
  const chordChanged = Object.keys(overrides).length > 0 || Object.keys(rootOverrides).length > 0;
  const selectValue = openSaved ? `saved:${openSaved.id}` : (template?.template.id ?? "");

  const markDone = async (exercise: RankedExercise) => {
    const next = [...completed, exercise.id];
    void persistCompletedExercises(user?.id ?? null, next);
    setCompleted(next);
    if (!signedIn) return;
    if (exercise.kind === "target_note") {
      await bumpSkillStat("target_note", exercise.content.tone ?? "third");
    } else {
      await bumpSkillStat("technique", exercise.kind);
    }
  };

  const progressionLabel = content
    ? progressionClosedLabel(content, key, naming, template?.template.title)
    : "Akkordfolge wählen";
  const dismissHint = () => {
    setHintOpen(false);
    if (typeof localStorage !== "undefined") localStorage.setItem("gitarhub.firstUseHintSeen", "1");
  };

  const startExercise = (exercise: RankedExercise) => {
    setActiveExercise(exercise);
    setAllExercisesOpen(false);
    requestAnimationFrame(() => {
      boardSectionRef.current?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  return (
    <div className="min-w-0 space-y-2 pb-20">
      {!hintOpen && <p className="sr-only">{APP_LEAD}</p>}
      {hintOpen && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-card/80 px-3 py-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-foreground">{APP_LEAD}</p>
            <ol className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <li>1. Akkordfolge wählen</li>
              <li>2. Passende Töne sehen</li>
              <li>3. Übung starten</li>
            </ol>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 self-start sm:self-auto"
            onClick={dismissHint}
          >
            Überspringen
          </Button>
        </div>
      )}

      <div
        data-testid="constraints"
        role="group"
        aria-label="Einstellungen"
        className={`${SETTINGS_BAR} ${SETTINGS_ROW}`}
      >
        <div className={`flex min-w-0 flex-col gap-0.5 ${SELECT_FIT}`}>
          <span aria-hidden className={SETTINGS_LABEL}>
            Akkordfolge
          </span>
          <Select
            value={selectValue}
            onValueChange={(id) => {
              if (id.startsWith("saved:")) {
                const saved = savedProgressions.find((entry) => entry.id === id.slice(6));
                if (!saved) return;
                onSearch({
                  t: undefined,
                  c: encodeProgression(saved.content),
                  ov: undefined,
                  rt: undefined,
                  k: saved.keyId,
                });
                return;
              }
              if (id && id !== template?.template.id) {
                onSearch({ t: id, c: undefined, ov: undefined, rt: undefined, k: search.k });
              }
            }}
          >
            <SelectTrigger
              title={progressionLabel}
              className={`h-8 min-w-0 gap-1 bg-background px-2 text-sm font-semibold ${SELECT_FIT}`}
              aria-label="Wähle eine Akkordfolge"
            >
              <span className="truncate">{progressionLabel}</span>
            </SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-1.5rem)]">
              {savedProgressions.length > 0 && (
                <SelectGroup>
                  <SelectLabel>Gespeichert</SelectLabel>
                  {savedProgressions.map((entry) => (
                    <SelectItem key={entry.id} value={`saved:${entry.id}`}>
                      <span className="font-medium">{entry.title}</span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
              {(["major", "minor"] as const).map((group) => (
                <SelectGroup key={group}>
                  <SelectLabel>{group === "major" ? "Dur" : "Moll"}</SelectLabel>
                  {progressions
                    .filter((entry) => entry.content.mode === group)
                    .map((entry) => (
                      <SelectItem key={entry.template.id} value={entry.template.id}>
                        <span className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
                          <span className="text-muted-foreground">
                            {progressionOptionLabel(entry.content, entry.template.title)}
                          </span>
                          <span className="font-medium">
                            {progressionChordLine(entry.content, key, naming)}
                          </span>
                        </span>
                      </SelectItem>
                    ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </div>
        <CompactSelect
          toolbar
          label="Tonart"
          value={keyId(key)}
          onChange={(next) => onSearch({ k: next })}
          options={allKeys(mode).map((entry) => ({
            value: keyId(entry),
            label: formatKey(entry, naming),
          }))}
        />
        <CompactSelect
          toolbar
          label="Lage"
          groupLabel="Handpositionen (sichtbarer Ausschnitt)"
          value={wholeBoard ? -1 : position}
          onChange={(next) => {
            onSearch({ p: next });
            setBoardReset((value) => value + 1);
          }}
          options={[
            ...positions.map((value) => ({
              value,
              label: lageOptionLabel(value, maxFret, compactLage),
            })),
            { value: -1, label: lageOptionLabel(null, maxFret, compactLage) },
          ]}
        />
      </div>
      <section ref={boardSectionRef} className="scroll-mt-24">
        <div
          className={activeExercise ? "flex flex-col gap-3 xl:flex-row xl:items-start" : undefined}
        >
          <div className="min-w-0 flex-1">
            <FretboardBox
              markers={fretMarkers}
              lowFret={boardLow}
              highFret={boardHigh}
              maxFret={maxFret}
              naming={naming}
              boardLabel="Griffbrett mit Akkordtönen und Zielton"
              piece={piece}
              beat={beat}
              diagrams={diagrams}
              focusIndex={focusIndex}
              nextIndex={nextSegment?.index ?? null}
              onSelectSegment={setSelectedSegment}
              layers={layers}
              onToggleLayer={(id) => setLayers((state) => ({ ...state, [id]: !state[id] }))}
              showTargetLayer={Boolean(activeTarget)}
              targetRole={activeTarget ? targetRole : null}
              uebungPiece={practiceTabs.uebung}
              omitTab={splitPracticeTab}
              compactDiagrams={Boolean(activeExercise)}
              resetKey={`${boardReset}:${maxFret}`}
              allowWholeLage
              onLageChange={(next) => {
                const mapped = next === null ? -1 : next;
                if (mapped !== (wholeBoard ? -1 : position)) onSearch({ p: mapped });
              }}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {ownSequence ? null : (
              <Segmented
                variant="switch"
                label="Variante"
                value={variant}
                onChange={(next) => {
                  onSearch({ v: next, p: undefined });
                  setBoardReset((value) => value + 1);
                }}
                options={VARIANTS.map((entry) => ({
                  value: entry.id,
                  label: entry.label,
                  hint: entry.hint,
                }))}
              />
              )}
              {chordChanged && (
                <Button
                  className="h-9"
                  onClick={() => {
                    const qualities = content.chords.map((_, index) => {
                      const segment = piece.segments.find((entry) => entry.chordIndex === index);
                      return segment?.chord.quality;
                    });
                    const roots = content.chords.map((_, index) => {
                      const segment = piece.segments.find((entry) => entry.chordIndex === index);
                      return segment?.chord.root;
                    });
                    const nextContent = contentWithChordEdits(content, { qualities, roots });
                    void persistProgression(user?.id, {
                      title: progressionChordLine(nextContent, key, naming),
                      content: nextContent,
                      keyId: keyId(key),
                    })
                      .then(async (saved) => {
                        setSavedProgressions(await loadSavedProgressions(user?.id));
                        onSearch({
                          t: undefined,
                          c: encodeProgression(saved.content),
                          ov: undefined,
                          rt: undefined,
                          k: keyId(key),
                        });
                        toast.success("Akkordfolge gespeichert.");
                      })
                      .catch((error: unknown) => {
                        toast.error(`Speichern fehlgeschlagen: ${errorMessage(error)}`);
                      });
                  }}
                >
                  Neue Akkordfolge speichern
                </Button>
              )}
            </div>
          </div>
          {activeExercise && (
            <aside className="min-w-0 rounded-lg border border-primary/40 bg-accent/40 p-3 xl:w-72">
              <p className="text-xs font-semibold text-primary">Aktive Übung</p>
              <div className="mt-2 flex items-start gap-3">
                <LevelRing level={activeExercise.level} />
                <h3 className="text-lg font-semibold">{activeExercise.title}</h3>
              </div>
              <p className="mt-2 text-sm">{activeExercise.instruction}</p>
              {activeTarget && (
                <p className="mt-2 text-sm font-medium">
                  Auf dem Griffbrett pulsiert jeweils die{" "}
                  {targetToneCaption(targetRole, focus.targetLabel)} des nächsten Akkords.
                </p>
              )}
              {activeExercise.kind === "chord_tones" && (
                <p className="mt-2 text-sm font-medium">
                  Die Akkordtöne des aktuellen Akkords bleiben auf dem Griffbrett sichtbar.
                </p>
              )}
              {activeExercise.kind === "solo" && (
                <p className="mt-2 text-sm font-medium">
                  Der Übungstab zeigt das Solo-Beispiel. Der Backingtab bleibt die Akkordfolge. Eine
                  eigene Idee setzt du im Builder.
                </p>
              )}
              {activeExercise.kind === "lick" && (
                <p className="mt-2 text-sm font-medium">
                  Der Übungstab zeigt ein Beispiel über{" "}
                  {activeExercise.content.bars === 1 ? "einen Takt" : "ein bis zwei Takte"}. Der
                  Backingtab bleibt die Akkordfolge. Eine eigene Idee setzt du im Builder.
                </p>
              )}
              {activeExercise.kind !== "lick" && activeExercise.kind !== "solo" && (
                <p className="mt-2 text-sm font-medium">
                  Der Übungstab folgt Tonart, Akkordfolge und Lage. Moll und Dur kommen aus dem
                  jeweiligen Akkord.
                </p>
              )}
              {activeExercise.kind === "free_improvisation" && (
                <p className="mt-2 text-sm font-medium">
                  Der Begleitloop läuft. Improvisiere mindestens{" "}
                  {activeExercise.content.minBars ?? 1} Takt.
                </p>
              )}
              {activeExercise.kind === "arpeggio" && (
                <p className="mt-2 text-sm font-medium">
                  Spiele die Akkordtöne nacheinander und wechsle mit dem Akkord.
                </p>
              )}
              {activeExercise.kind === "call_response" && (
                <p className="mt-2 text-sm font-medium">
                  Spiele Frage und Antwort über {activeExercise.content.bars ?? 2} Takte.
                </p>
              )}
              {activeExercise.kind === "transpose" && (
                <p className="mt-2 text-sm font-medium">
                  Versetze das Motiv um {activeExercise.content.semitones ?? 2} Halbtöne.
                </p>
              )}
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
                {activeExercise.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <Button
                variant="secondary"
                className="mt-4 h-11"
                onClick={() => setActiveExercise(null)}
              >
                Übung beenden
              </Button>
            </aside>
          )}
        </div>
        {splitPracticeTab && (
          <div className="mt-3" data-testid="practice-tab-dock">
            <PracticeTabs tabs={practiceTabs} naming={naming} beat={beat} />
          </div>
        )}
        {activeExercise && (
          <UserBuilderDock
            {...exerciseBuilder(templates, activeExercise.kind, activeExercise.content.templateId)}
            naming={naming}
            maxFret={maxFret}
            guitarType={guitarType}
            mode={mode}
          />
        )}
      </section>

      <Panel title="Nächste Übung">
        {practiceReady ? (
          <ol className="grid gap-3 lg:grid-cols-2">
            {visibleExercises.map((exercise) => (
              <ExerciseCard
                key={exercise.id}
                exercise={exercise}
                done={completedSet.has(exercise.id)}
                highlighted={nextExercise?.id === exercise.id}
                active={activeExercise?.id === exercise.id}
                onStart={() => startExercise(exercise)}
                onDone={() => markDone(exercise)}
              />
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">Übungen werden geladen …</p>
        )}
      </Panel>

      <div className="flex flex-wrap justify-center gap-2 pb-6">
        {overviewButton}
        <Button variant="secondary" className="h-11" onClick={() => setAllExercisesOpen(true)}>
          Alle Übungen
        </Button>
      </div>

      {overview}

      <Dialog open={allExercisesOpen} onOpenChange={setAllExercisesOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Alle Übungen</DialogTitle>
            <DialogDescription>
              Übersicht nach Level. Starte eine Übung, danach hakst du die Schritte ab.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-2">
            {(practiceReady ? exercisePool : []).map((exercise) => (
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
                  variant={activeExercise?.id === exercise.id ? "secondary" : "default"}
                  onClick={() => startExercise(exercise)}
                >
                  {activeExercise?.id === exercise.id ? "Läuft" : "Starten"}
                </Button>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>

      <PracticePlayer
        mini
        label="Begleitloop"
        piece={piece}
        settings={player}
        guitarType={guitarType}
        onSettings={(patch) => setPlayer((state) => ({ ...state, ...patch }))}
        onBeat={(next) => setBeat((prev) => (uiBeatChanged(prev, next) ? next : prev))}
      />

      <Dialog open={editChord !== null} onOpenChange={(open) => !open && setEditChord(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Akkord ändern</DialogTitle>
            <DialogDescription>
              Grundton, Powerchord, Sus, Add und Septime gelten frei für diesen Akkord in allen
              Tonarten.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm font-medium">Grundton</p>
          <div className="flex flex-wrap gap-1.5">
            {(["1", "b2", "2", "b3", "3", "4", "b5", "5", "b6", "6", "b7", "7"] as IntervalName[]).map(
              (root) => {
                const current =
                  editChord !== null
                    ? (rootOverrides[editChord] ?? content?.chords[editChord]?.root ?? null)
                    : null;
                return (
                  <Button
                    key={root}
                    variant={current === root ? "default" : "secondary"}
                    className="h-11"
                    onClick={() => {
                      if (editChord === null) return;
                      onSearch({ rt: encodeRootOverrides({ ...rootOverrides, [editChord]: root }) });
                    }}
                  >
                    {root}
                  </Button>
                );
              },
            )}
          </div>
          <p className="text-sm font-medium">Akkordtyp</p>
          <div className="flex flex-wrap gap-1.5">
            {chordQualities.map((quality) => {
              const active = editChord !== null && (overrides[editChord] ?? null) === quality;
              return (
                <Button
                  key={quality}
                  variant={active ? "default" : "secondary"}
                  className="h-11"
                  onClick={() => {
                    if (editChord === null) return;
                    onSearch({ ov: encodeOverrides({ ...overrides, [editChord]: quality }) });
                  }}
                >
                  {CHORD_QUALITIES[quality].suffix || "Dur"}
                </Button>
              );
            })}
          </div>
          {editChord !== null &&
            (isChordQuality(overrides[editChord]) || isIntervalName(rootOverrides[editChord])) && (
            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => {
                  const nextQuality: Record<number, ChordQuality> = { ...overrides };
                  const nextRoot: Record<number, IntervalName> = { ...rootOverrides };
                  delete nextQuality[editChord];
                  delete nextRoot[editChord];
                  onSearch({ ov: encodeOverrides(nextQuality), rt: encodeRootOverrides(nextRoot) });
                  setEditChord(null);
                }}
              >
                Zurück zur Variante
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ExerciseCard({
  exercise,
  done,
  highlighted,
  active,
  onStart,
  onDone,
}: {
  exercise: RankedExercise;
  done: boolean;
  highlighted: boolean;
  active: boolean;
  onStart: () => void;
  onDone: () => Promise<void>;
}) {
  return (
    <li
      className={
        highlighted
          ? "rounded-xl border border-primary bg-accent/30 p-4"
          : "rounded-xl border border-border bg-card/40 p-4"
      }
    >
      <div className="flex items-start gap-3">
        <LevelRing level={exercise.level} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold">{exercise.title}</h3>
            {done && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
                <Check className="size-4" /> Geschafft
              </span>
            )}
            {highlighted && !done && (
              <span className="text-sm font-semibold text-primary">Als Nächstes</span>
            )}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{exercise.instruction}</p>
          <div className="mt-3">
            <Button className="h-11" variant={active ? "secondary" : "default"} onClick={onStart}>
              {active ? "Übung läuft" : "Übung starten"}
            </Button>
          </div>
          {active ? (
            <ExerciseSteps exercise={exercise} done={done} onDone={onDone} />
          ) : (
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              {exercise.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </li>
  );
}

function ExerciseSteps({
  exercise,
  done,
  onDone,
}: {
  exercise: RankedExercise;
  done: boolean;
  onDone: () => Promise<void>;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const steps = exercise.steps;
  const remaining = steps.filter((_, index) => !checked[`${exercise.id}:${index}`]).length;
  const allChecked = remaining === 0;
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs text-muted-foreground">
        Hake die Schritte ab, wenn du sie gespielt hast.
      </p>
      <ol className="space-y-2">
        {steps.map((step, index) => {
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
      {!done && (
        <Button
          variant="secondary"
          className="h-11"
          disabled={!allChecked}
          onClick={() => {
            void onDone().catch((error) => {
              toast.error(`Konnte nicht gespeichert werden: ${errorMessage(error)}`);
            });
          }}
        >
          {allChecked ? "Übung abhaken" : "Erst alle Schritte abhaken"}
        </Button>
      )}
    </div>
  );
}
