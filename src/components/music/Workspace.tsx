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
import { ChordDiagram } from "@/components/music/ChordDiagram";
import {
  CompactSelect,
  Panel,
  SETTINGS_BAR,
  SETTINGS_LABEL,
  StateMessage,
} from "@/components/music/controls";
import { Fretboard } from "@/components/music/Fretboard";
import { PracticePlayer, type PlayerSettings } from "@/components/music/PracticePlayer";
import { TabLegend, TabView } from "@/components/music/TabView";
import { UserBuilderDock } from "@/components/music/UserBuilderDock";
import { builderOffer, chordTemplate, melodyTemplate } from "@/lib/builder-practice";
import { APP_LEAD } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import { useHydrated } from "@/hooks/use-hydrated";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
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
  levelRingColor,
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
  relativeAxisHint,
} from "@/lib/progressions";
import {
  contentWithQualities,
  findSavedProgression,
  loadSavedProgressions,
  persistProgression,
  type SavedProgression,
} from "@/lib/saved-progressions";
import { LAGE_SPAN, lageOptionLabel, lageWindow } from "@/lib/neck-view";
import { readLoopSettings } from "@/lib/loop-settings";
import { progressionTemplates } from "@/lib/templates";
import {
  decodeOverrides,
  decodeProgression,
  encodeOverrides,
  encodeProgression,
} from "@/lib/workspace-params";
import type { WorkspaceSearch } from "@/lib/workspace-search";
import { type Variant, VARIANTS, clampBpm, romanNumeral } from "@/music/core/progression";
import {
  CHORD_QUALITIES,
  type ChordQuality,
  visibleChordQualityIds,
  type ChordToneRole,
  allKeys,
  chordSymbol,
  formatKey,
  isChordQuality,
  keyFromPc,
  keyId,
  notePc,
  parseKeyId,
} from "@/music/core/theory";
import { availablePositions, clampPosition } from "@/music/guitar/fretboard";
import { DEFAULT_POSITION, realizeProgression } from "@/music/guitar/realize";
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

function LevelRing({ level }: { level: number }) {
  return (
    <span
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-[3px] text-sm font-bold"
      style={{ borderColor: levelRingColor(level) }}
      aria-label={`Level ${level}`}
    >
      {level}
    </span>
  );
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
  const boardSectionRef = useRef<HTMLElement>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const [allExercisesOpen, setAllExercisesOpen] = useState(false);
  const [boardReset, setBoardReset] = useState(0);
  const [savedProgressions, setSavedProgressions] = useState<SavedProgression[]>([]);
  const [editChord, setEditChord] = useState<number | null>(null);
  const [player, setPlayer] = useState<PlayerSettings>({
    bpm: clampBpm(search.bpm ?? 90),
    meter: search.m ?? "4/4",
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
  const variant: Variant = search.v ?? "basis";
  const wholeBoard = search.p === -1;
  const position = clampPosition(
    wholeBoard
      ? DEFAULT_POSITION[variant][guitarType]
      : (search.p ?? DEFAULT_POSITION[variant][guitarType]),
    maxFret,
  );
  const overrides = useMemo(() => decodeOverrides(search.ov), [search.ov]);
  const completedSet = useMemo(() => new Set(completed), [completed]);
  const exercisePool = practiceExercisePool(ranked, signedIn);
  const visibleExercises = practiceExercisePair(exercisePool, completedSet);
  const nextExercise = nextOpenExercise(exercisePool, completedSet, true);
  const practiceReady = !authPending && progressReady;

  const piece = useMemo(
    () =>
      content
        ? realizeProgression(content, key, {
            variant,
            meter: player.meter,
            barsPerChord: player.barsPerChord,
            overrides,
            maxFret,
            position,
          })
        : null,
    // key is derived from its id
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      content && encodeProgression(content),
      keyId(key),
      variant,
      player.meter,
      player.barsPerChord,
      overrides,
      maxFret,
      position,
    ],
  );

  const overview = (
    <AllProgressions
      open={search.alle === 1}
      onOpenChange={(open) => onSearch({ alle: open ? 1 : undefined })}
      saved={savedProgressions}
      naming={naming}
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
          alle: undefined,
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

  const playingSegment =
    beat === null
      ? null
      : piece.segments.find((s) => beat >= s.start && beat < s.start + s.duration);
  const focusIndex = playingSegment
    ? playingSegment.index
    : Math.min(selectedSegment, piece.segments.length - 1);
  const focusSegment = piece.segments[focusIndex];
  const activeTarget = activeExercise?.kind === "target_note" ? activeExercise : undefined;
  const targetRole: ChordToneRole = activeTarget?.content.tone ?? "third";
  const focus = chordFocus(piece, focusIndex, {
    labels: "notes",
    naming,
    targetRole,
    fullNeck: true,
  });
  const fretMarkers = filterFretMarkers(focus.markers, {
    ...layers,
    target: layers.target && Boolean(activeTarget),
  });
  const nextSegment =
    piece.segments.find(
      (segment) =>
        segment.index > focusIndex && segment.chordIndex !== piece.segments[focusIndex]?.chordIndex,
    ) ??
    piece.segments.find((segment) => segment.chordIndex !== piece.segments[focusIndex]?.chordIndex);
  const positions = availablePositions(maxFret);
  const [boardLow, boardHigh] = lageWindow(wholeBoard ? null : position, maxFret);
  const savedMatch = findSavedProgression(savedProgressions, search.c);
  const chordChanged = Object.keys(overrides).length > 0;
  const selectValue = savedMatch ? `saved:${savedMatch.id}` : (template?.template.id ?? "");
  const editing = editChord === null ? undefined : content.chords[editChord];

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

  const practiceChords = progressionChordLine(content, key, naming);
  const progressionLabel = savedMatch
    ? savedMatch.title
    : search.c && !search.t
      ? `Eigene Folge · ${practiceChords}`
      : content
        ? progressionClosedLabel(content, key, naming, template?.template.title)
        : "Akkordfolge wählen";
  const currentChordName = focusSegment
    ? chordSymbol(focusSegment.resolved.root, focusSegment.resolved.quality, naming)
    : "";
  const nextChordName = nextSegment
    ? chordSymbol(nextSegment.resolved.root, nextSegment.resolved.quality, naming)
    : "";
  const axisHint = relativeAxisHint(content);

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
    <div className="min-w-0 space-y-2">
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

      <div data-testid="constraints" className={SETTINGS_BAR}>
        <PracticePlayer
          label="Einstellungen"
          piece={piece}
          settings={player}
          guitarType={guitarType}
          onSettings={(patch) => setPlayer((state) => ({ ...state, ...patch }))}
          onBeat={setBeat}
          leading={
            <>
              <div className="-order-2 col-span-2 flex min-w-0 flex-col gap-1 sm:order-none sm:basis-full lg:flex-1 lg:basis-64 xl:basis-0">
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
                        k: saved.keyId,
                      });
                      return;
                    }
                    if (id && id !== template?.template.id) {
                      onSearch({ t: id, c: undefined, ov: undefined, k: search.k });
                    }
                  }}
                >
                  <SelectTrigger
                    title={progressionLabel}
                    className="h-10 min-w-0 gap-1 bg-background px-2.5 text-sm font-semibold"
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
                className="-order-1 sm:order-none sm:w-28 xl:w-[6.5rem] xl:shrink-0"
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
                className="col-span-2 sm:w-56 xl:w-[13rem] xl:shrink-0"
                label="Lage"
                groupLabel="Handpositionen (sichtbarer Ausschnitt)"
                describedBy="lage-hint"
                value={wholeBoard ? -1 : position}
                onChange={(next) => {
                  onSearch({ p: next });
                  setBoardReset((value) => value + 1);
                }}
                options={[
                  ...positions.map((value) => ({
                    value,
                    label: lageOptionLabel(value, maxFret),
                  })),
                  { value: -1, label: lageOptionLabel(null, maxFret) },
                ]}
              />
              <CompactSelect
                toolbar
                className="-order-1 sm:order-none sm:w-32 xl:w-[7.5rem] xl:shrink-0"
                label="Variante"
                value={variant}
                onChange={(next) => {
                  onSearch({ v: next, p: undefined });
                  setBoardReset((value) => value + 1);
                }}
                options={VARIANTS.map((entry) => ({ value: entry.id, label: entry.label }))}
              />
            </>
          }
        />
      </div>
      {axisHint && <p className="text-xs text-muted-foreground">{axisHint}</p>}

      <section
        ref={boardSectionRef}
        className="scroll-mt-24 rounded-xl border border-border bg-card/40 px-3 py-3 sm:px-5 sm:py-4"
      >
        <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="flex flex-wrap items-end gap-2">
            {focusSegment && (
              <div
                key={focusIndex}
                className={`rounded-lg border border-primary bg-accent px-3 py-1.5 ${reducedMotion ? "" : "chord-flash"}`}
              >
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
          <p
            id="lage-hint"
            className="text-[13px] leading-snug text-muted-foreground lg:max-w-md lg:text-right"
          >
            Jede Lage zeigt {LAGE_SPAN} Bünde. Die typischen Handpositionen liegen 2–3 Bünde
            auseinander und überlappen sich.
          </p>
        </div>
        <div
          className={
            activeExercise ? "flex flex-col gap-4 xl:flex-row xl:items-stretch" : undefined
          }
        >
          <div className="min-w-0 flex-1">
            <Fretboard
              markers={fretMarkers}
              lowFret={boardLow}
              highFret={boardHigh}
              maxFret={maxFret}
              naming={naming}
              interactive
              resetKey={`${boardReset}:${maxFret}`}
              allowWholeLage
              onLageChange={(next) => {
                const mapped = next === null ? -1 : next;
                if (mapped !== (wholeBoard ? -1 : position)) onSearch({ p: mapped });
              }}
              label="Griffbrett mit Akkordtönen und Zielton"
            />
            <div
              role="group"
              aria-label="Ebenen auf dem Griffbrett"
              className="mt-2 flex flex-wrap gap-1.5 sm:gap-2"
            >
              {(
                [
                  ["root", "Grundton", "bg-primary"],
                  ["tone", "Akkordtöne", "bg-tone"],
                  ["scale", "Tonleiterton", "bg-fret-scale"],
                  ["played", "Grifftöne", "border-2 border-played bg-tone"],
                  ...(activeTarget
                    ? ([["target", "Zielton", "border-2 border-target"]] as const)
                    : []),
                ] as const
              ).map(([id, label, swatch]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={layers[id]}
                  onClick={() => setLayers((state) => ({ ...state, [id]: !state[id] }))}
                  className={
                    layers[id]
                      ? "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary bg-primary/15 py-0.5 pr-1.5 pl-2 text-xs font-semibold text-foreground sm:min-h-10 sm:gap-2 sm:py-1 sm:pr-2 sm:pl-3 sm:text-sm"
                      : "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-dashed border-muted-foreground/60 bg-transparent py-0.5 pr-1.5 pl-2 text-xs text-muted-foreground hover:text-foreground sm:min-h-10 sm:gap-2 sm:py-1 sm:pl-3 sm:text-sm"
                  }
                >
                  <span
                    aria-hidden
                    className={`size-3 shrink-0 rounded-full sm:size-3.5 ${swatch} ${layers[id] ? "" : "opacity-50"}`}
                  />
                  {label}
                  <span
                    aria-hidden
                    className={
                      layers[id]
                        ? "inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground sm:size-6"
                        : "hidden min-w-12 items-center justify-center rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-muted-foreground sm:inline-flex"
                    }
                  >
                    {layers[id] ? <Check className="size-3.5" strokeWidth={3} /> : "Aus"}
                  </span>
                </button>
              ))}
            </div>
          </div>
          {activeExercise && (
            <aside className="min-w-0 rounded-lg border border-primary/40 bg-accent/40 p-4 xl:w-80">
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
                  Nutze die Tab-Ansicht der Folge als Orientierung für die Melodie.
                </p>
              )}
              {activeExercise.kind === "lick" && (
                <p className="mt-2 text-sm font-medium">
                  Spiele das Lick über {activeExercise.content.bars === 1 ? "einen Takt" : "ein bis zwei Takte"}.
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
        {activeExercise && (
          <UserBuilderDock
            offer={builderOffer(
              activeExercise.kind,
              melodyTemplate(templates, activeExercise.content.templateId),
              chordTemplate(templates, activeExercise.content.templateId),
            )}
            melody={melodyTemplate(templates, activeExercise.content.templateId)}
            chord={chordTemplate(templates, activeExercise.content.templateId)}
            naming={naming}
            maxFret={maxFret}
            guitarType={guitarType}
            keyPc={notePc(key.tonic)}
            mode={mode}
            position={position}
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

      <Panel title="Griffbilder" className="min-w-0 p-3 sm:p-4">
        <div className="flex max-w-full gap-3 overflow-x-auto overscroll-x-contain pb-2">
          {piece.segments.map((segment) => {
            const current = segment.index === focusIndex;
            const next = nextSegment?.index === segment.index && !current;
            return (
              <ChordDiagram
                key={segment.index}
                voicing={segment.voicing}
                root={segment.resolved.root}
                quality={segment.resolved.quality}
                name={chordSymbol(segment.resolved.root, segment.resolved.quality, naming)}
                caption={romanNumeral(segment.chord, mode)}
                active={current}
                next={next}
                labels="notes"
                naming={naming}
                onClick={() => setSelectedSegment(segment.index)}
              />
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {focusSegment && (
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => setEditChord(focusSegment.chordIndex)}
            >
              Akkordtyp von{" "}
              {chordSymbol(focusSegment.resolved.root, focusSegment.resolved.quality, naming)}{" "}
              ändern
            </Button>
          )}
          {chordChanged && (
            <Button
              className="h-9"
              onClick={() => {
                const qualities = content.chords.map((_, index) => {
                  const segment = piece.segments.find((entry) => entry.chordIndex === index);
                  return segment?.chord.quality;
                });
                const nextContent = contentWithQualities(content, qualities);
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
      </Panel>

      <Panel title="Tabulatur Begleitloop" className="min-w-0">
        <div className="max-w-full overflow-x-auto overscroll-x-contain pb-1">
          <TabView piece={piece} naming={naming} beat={beat} />
        </div>
        <div className="mt-3">
          <TabLegend />
        </div>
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

      <Dialog open={editChord !== null} onOpenChange={(open) => !open && setEditChord(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Akkordtyp ändern</DialogTitle>
            <DialogDescription>
              Deine Änderung gilt für diesen Akkord in allen Tonarten.
            </DialogDescription>
          </DialogHeader>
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
                    setEditChord(null);
                  }}
                >
                  {CHORD_QUALITIES[quality].suffix || "Dur"}
                </Button>
              );
            })}
          </div>
          {editChord !== null && isChordQuality(overrides[editChord]) && (
            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => {
                  const next: Record<number, ChordQuality> = { ...overrides };
                  delete next[editChord];
                  onSearch({ ov: encodeOverrides(next) });
                  setEditChord(null);
                }}
              >
                Zurück zur Variante{editing ? "" : ""}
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
