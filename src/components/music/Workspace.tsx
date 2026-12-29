import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate as useRouterNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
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
import { CompactSelect, Panel, StateMessage } from "@/components/music/controls";
import { Fretboard } from "@/components/music/Fretboard";
import {
  PracticePlayer,
  type PlayerSettings,
  formatDuration,
} from "@/components/music/PracticePlayer";
import { TabLegend, TabView } from "@/components/music/TabView";
import { APP_LEAD } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { DEFAULT_KEY_ID, DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import {
  authUserQuery,
  bumpSkillStat,
  errorMessage,
  logPracticeSession,
  templatesQuery,
} from "@/lib/data";
import {
  levelRingColor,
  nextOpenExercise,
  practiceExercisePair,
  practiceExercisePool,
  rankExercises,
  readCompletedExercises,
  writeCompletedExercises,
  type RankedExercise,
} from "@/lib/exercises";
import {
  DEFAULT_FRETBOARD_LAYERS,
  filterFretMarkers,
  type FretboardLayers,
} from "@/lib/fretboard-layers";
import { progressionChordLine, progressionOptionLabel, relativeAxisHint } from "@/lib/progressions";
import { phrasingExercises, progressionTemplates, targetExercises } from "@/lib/templates";
import {
  compact,
  decodeOverrides,
  decodeProgression,
  encodeOverrides,
  encodeProgression,
} from "@/lib/workspace-params";
import type { WorkspaceSearch } from "@/lib/workspace-search";
import { type Variant, VARIANTS, clampBpm, romanNumeral } from "@/music/core/progression";
import {
  CHORD_QUALITIES,
  CHORD_QUALITY_IDS,
  type ChordQuality,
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
import {
  MAX_MAX_FRET,
  MIN_MAX_FRET,
  availablePositions,
  clampPosition,
} from "@/music/guitar/fretboard";
import { DEFAULT_POSITION, realizeProgression } from "@/music/guitar/realize";
import { type LabelMode, chordFocus } from "@/music/guitar/tab";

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
  const queryClient = useQueryClient();
  const routerNavigate = useRouterNavigate();
  const { data: templates } = useSuspenseQuery(templatesQuery);
  const { data: user } = useQuery(authUserQuery);
  const signedIn = Boolean(user);
  const { guitarType, maxFret, naming } = useGuitar(undefined, search.f);

  const progressions = progressionTemplates(templates);
  const defaultTemplate = progressions.find(
    (entry) => entry.template.id === DEFAULT_PROGRESSION_ID,
  );
  const template = progressions.find(
    (entry) => entry.template.id === (search.t ?? DEFAULT_PROGRESSION_ID),
  );
  const content =
    decodeProgression(search.c) ?? template?.content ?? defaultTemplate?.content ?? null;
  const ranked = rankExercises(targetExercises(templates), phrasingExercises(templates));

  const [selectedSegment, setSelectedSegment] = useState(0);
  const [beat, setBeat] = useState<number | null>(null);
  const [labels, setLabels] = useState<LabelMode>("notes");
  const [layers, setLayers] = useState<FretboardLayers>(DEFAULT_FRETBOARD_LAYERS);
  const [activeExercise, setActiveExercise] = useState<RankedExercise | null>(null);
  const boardSectionRef = useRef<HTMLElement>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [loggedAt, setLoggedAt] = useState(0);
  const [allExercisesOpen, setAllExercisesOpen] = useState(false);
  const [editChord, setEditChord] = useState<number | null>(null);
  const [player, setPlayer] = useState<PlayerSettings>({
    bpm: clampBpm(search.bpm ?? 90),
    meter: search.m ?? "4/4",
    barsPerChord: search.len === 2 ? 2 : 1,
    countInBars: 1,
  });
  const [hintOpen, setHintOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (signedIn) {
      setHintOpen(false);
      return;
    }
    if (typeof localStorage === "undefined") return;
    if (!localStorage.getItem("gitarhub.firstUseHintSeen")) setHintOpen(true);
  }, [signedIn]);

  useEffect(() => {
    setCompleted(readCompletedExercises(user?.id ?? null));
  }, [user?.id]);

  const mode = content?.mode ?? "minor";
  const parsedKey = parseKeyId(search.k ?? (search.t || search.c ? undefined : DEFAULT_KEY_ID));
  const key = parsedKey
    ? keyFromPc(notePc(parsedKey.tonic), mode)
    : keyFromPc(mode === "major" ? 0 : 9, mode);
  const variant: Variant = search.v ?? "basis";
  const position = clampPosition(search.p ?? DEFAULT_POSITION[variant][guitarType], maxFret);
  const overrides = useMemo(() => decodeOverrides(search.ov), [search.ov]);
  const completedSet = useMemo(() => new Set(completed), [completed]);
  const exercisePool = practiceExercisePool(ranked, signedIn);
  const visibleExercises = practiceExercisePair(exercisePool, completedSet);
  const nextExercise = nextOpenExercise(exercisePool, completedSet, true);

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

  const title =
    search.c && !search.t ? "Eigene Folge" : (template?.template.title ?? "Akkordfolge");

  const leaveTo = async (target: { type: "list" } | { type: "template"; id: string }) => {
    if (target.type === "list") {
      await routerNavigate({ to: "/akkordfolgen" });
      return;
    }
    onSearch({
      t: target.id,
      c: undefined,
      ov: undefined,
      k: search.k,
    });
  };

  const log = useMutation({
    mutationFn: () =>
      logPracticeSession({
        title,
        key: keyId(key),
        guitar_type: guitarType,
        tempo_bpm: player.bpm,
        duration_seconds: Math.round(elapsed - loggedAt),
        template_id: template?.template.id ?? null,
      }),
    onSuccess: async () => {
      setLoggedAt(elapsed);
      await queryClient.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Übung eingetragen. Gut gemacht!");
    },
    onError: (error) => toast.error(`Eintragen fehlgeschlagen: ${errorMessage(error)}`),
  });

  if (!content || !piece) {
    return (
      <StateMessage
        title="Diese Akkordfolge gibt es nicht"
        text="Wähle eine Vorlage aus der Übersicht."
      >
        <Button asChild>
          <Link to="/akkordfolgen">Zu den Akkordfolgen</Link>
        </Button>
      </StateMessage>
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
  const activeTarget = activeExercise?.kind === "target" ? activeExercise : undefined;
  const targetRole: ChordToneRole = activeTarget?.content.tone ?? "third";
  const focus = chordFocus(piece, focusIndex, { labels, naming, targetRole });
  const fretMarkers = filterFretMarkers(focus.markers, {
    ...layers,
    target: layers.target && Boolean(activeTarget),
  });
  const chordLine = piece.segments
    .filter(
      (segment, index, segments) =>
        index === 0 || segment.chordIndex !== segments[index - 1]?.chordIndex,
    )
    .map((segment) => chordSymbol(segment.resolved.root, segment.resolved.quality, naming))
    .join(" – ");
  const nextSegment =
    piece.segments.find(
      (segment) =>
        segment.index > focusIndex && segment.chordIndex !== piece.segments[focusIndex]?.chordIndex,
    ) ??
    piece.segments.find((segment) => segment.chordIndex !== piece.segments[focusIndex]?.chordIndex);
  const unlogged = Math.round(elapsed - loggedAt);
  const positions = availablePositions(maxFret);
  const editing = editChord === null ? undefined : content.chords[editChord];
  const maxFretOptions = Array.from(
    { length: MAX_MAX_FRET - MIN_MAX_FRET + 1 },
    (_, index) => MIN_MAX_FRET + index,
  );

  const markDone = async (exercise: RankedExercise) => {
    const next = [...completed, exercise.template.id];
    writeCompletedExercises(user?.id ?? null, next);
    setCompleted(next);
    if (!signedIn) return;
    if (exercise.kind === "target") {
      await bumpSkillStat("target_note", exercise.content.tone ?? "third");
    } else {
      await bumpSkillStat("technique", "phrasing");
    }
  };

  const progressionLabel =
    search.c && !search.t
      ? "Eigene Folge"
      : content
        ? progressionOptionLabel(content)
        : "Akkordfolge wählen";
  const currentChordName = focusSegment
    ? chordSymbol(focusSegment.resolved.root, focusSegment.resolved.quality, naming)
    : "";
  const nextChordName = nextSegment
    ? chordSymbol(nextSegment.resolved.root, nextSegment.resolved.quality, naming)
    : "";
  const axisHint = relativeAxisHint(content);
  const variantHint = VARIANTS.find((entry) => entry.id === variant)?.hint;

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
    <div className="min-h-screen overflow-x-hidden pb-24 md:pb-8">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] min-w-0 space-y-2 px-4 py-2 sm:px-8">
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
            <Button variant="ghost" size="sm" className="h-8 self-start sm:self-auto" onClick={dismissHint}>
              Überspringen
            </Button>
          </div>
        )}

        <div data-testid="constraints" className="space-y-2">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-end">
            <Select
              value={template?.template.id ?? ""}
              onValueChange={(id) => {
                if (id && id !== template?.template.id) void leaveTo({ type: "template", id });
              }}
            >
              <SelectTrigger
                className="h-11 min-w-0 flex-1 text-base font-semibold lg:max-w-md"
                aria-label="Wähle eine Akkordfolge"
              >
                <span className="truncate">{progressionLabel}</span>
              </SelectTrigger>
              <SelectContent className="max-w-[calc(100vw-1.5rem)]">
                {(["major", "minor"] as const).map((group) => (
                  <SelectGroup key={group}>
                    <SelectLabel>{group === "major" ? "Dur" : "Moll"}</SelectLabel>
                    {progressions
                      .filter((entry) => entry.content.mode === group)
                      .map((entry) => (
                        <SelectItem key={entry.template.id} value={entry.template.id}>
                          <span className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
                            <span className="text-muted-foreground">
                              {progressionOptionLabel(entry.content)}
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
            <p className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {chordLine}
            </p>
          </div>
          {axisHint && <p className="text-xs text-muted-foreground">{axisHint}</p>}
        </div>

        <section ref={boardSectionRef} className="rounded-xl border border-border bg-card/40 px-3 py-2 sm:px-4">
          <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
            <div className="flex flex-wrap items-end gap-2">
              {focusSegment && (
                <div
                  key={focusIndex}
                  className={`rounded-lg border border-primary bg-accent px-3 py-1.5 ${reducedMotion ? "" : "chord-flash"}`}
                >
                  <p className="text-[11px] text-muted-foreground">Aktuell</p>
                  <p className="font-display text-2xl font-semibold leading-none sm:text-3xl">{currentChordName}</p>
                </div>
              )}
              {nextSegment && (
                <div className="rounded-lg border border-border px-3 py-1.5">
                  <p className="text-[11px] text-muted-foreground">Als Nächstes</p>
                  <p className="font-display text-xl font-semibold leading-none text-muted-foreground sm:text-2xl">
                    {nextChordName}
                  </p>
                </div>
              )}
            </div>
            <CompactSelect
              className="w-[7.5rem]"
              label="Anzeige"
              value={labels}
              onChange={setLabels}
              options={[
                { value: "notes", label: "Noten" },
                { value: "intervals", label: "Intervalle" },
              ]}
            />
          </div>
          <div
            className={
              activeExercise ? "flex flex-col gap-4 xl:flex-row xl:items-stretch" : undefined
            }
          >
            <div className="min-w-0 flex-1">
              <Fretboard
                markers={fretMarkers}
                lowFret={focus.lowFret}
                highFret={focus.highFret}
                naming={naming}
                label="Griffbrett mit Akkordtönen und Zielton"
              />
              <div className="mt-1 flex flex-wrap gap-1.5">
                {(
                  [
                    ["root", "Grundton des Akkords", "bg-primary"],
                    ["tone", "weiterer Akkordton", "bg-tone"],
                    ["scale", "Ton der Tonleiter", "bg-scale-note"],
                    ["played", "gespielter Griff", "border-2 border-played bg-tone"],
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
                        ? "inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/70 bg-primary/15 px-3 text-xs font-semibold text-foreground"
                        : "inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-transparent px-3 text-xs text-muted-foreground"
                    }
                  >
                    <span className={`size-3 rounded-full ${swatch}`} />
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {activeExercise && (
              <aside className="min-w-0 rounded-lg border border-primary/40 bg-accent/40 p-4 xl:w-80">
                <p className="text-xs font-semibold text-primary">Aktive Übung</p>
                <div className="mt-2 flex items-start gap-3">
                  <LevelRing level={activeExercise.level} />
                  <h3 className="text-lg font-semibold">{activeExercise.template.title}</h3>
                </div>
                <p className="mt-2 text-sm">{activeExercise.instruction}</p>
                {activeTarget && (
                  <p className="mt-2 text-sm font-medium">
                    Auf dem Griffbrett pulsiert jeweils die{" "}
                    {targetToneCaption(targetRole, focus.targetLabel)} des nächsten Akkords.
                  </p>
                )}
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
                  {activeExercise.content.steps.map((step) => (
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
        </section>

        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-card/70 px-3 py-2">
          <CompactSelect
            className="w-[7.25rem] max-w-full shrink-0"
            label="Tonart"
            value={keyId(key)}
            onChange={(next) => onSearch({ k: next })}
            options={allKeys(mode).map((entry) => ({
              value: keyId(entry),
              label: formatKey(entry, naming),
            }))}
          />
          <CompactSelect
            className="w-[6.5rem] max-w-full"
            label="Lage"
            value={position}
            onChange={(next) => onSearch({ p: next })}
            options={positions.map((value) => ({
              value,
              label: value === 0 ? "Offen" : `${value}. Bund`,
            }))}
          />
          <CompactSelect
            className="w-[7.25rem] max-w-full"
            label="Höchster Bund"
            value={maxFret}
            onChange={(next) => onSearch({ f: next, p: clampPosition(position, next) })}
            options={maxFretOptions.map((value) => ({ value, label: String(value) }))}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Variante">
              {VARIANTS.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  aria-pressed={variant === entry.id}
                  title={entry.hint}
                  onClick={() => onSearch({ v: entry.id, p: undefined })}
                  className={
                    variant === entry.id
                      ? "h-10 rounded-md border border-primary bg-primary px-3 text-sm font-semibold text-primary-foreground"
                      : "h-10 rounded-md border border-border bg-secondary px-3 text-sm font-medium text-secondary-foreground"
                  }
                >
                  {entry.label}
                </button>
              ))}
            </div>
            {variantHint && (
              <p className="text-xs text-muted-foreground">
                Gleiche Folge, {variant === "basis" ? "ohne Zusatznoten" : "mehr Zusatznoten"}: {variantHint}
              </p>
            )}
          </div>
        </div>

        <Panel title="Begleitloop" className="min-w-0 p-3 sm:p-4">
          <PracticePlayer
            piece={piece}
            settings={player}
            onSettings={(patch) => setPlayer((state) => ({ ...state, ...patch }))}
            onBeat={setBeat}
            onElapsed={setElapsed}
          />
          {signedIn && (
            <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center">
              <Button
                variant="secondary"
                className="h-11"
                disabled={unlogged < 5 || log.isPending}
                onClick={() => log.mutate()}
              >
                {log.isPending ? "Wird eingetragen …" : "Übung eintragen"}
              </Button>
              <p className="text-sm text-muted-foreground">
                {unlogged >= 5
                  ? `${formatDuration(unlogged)} bei ${player.bpm} BPM`
                  : "Nach 5 Sekunden Üben kannst du die Einheit eintragen."}
              </p>
            </div>
          )}
        </Panel>

        <Panel title="Nächste Übung">
          <ol className="grid gap-3 lg:grid-cols-2">
            {visibleExercises.map((exercise) => (
              <ExerciseCard
                key={exercise.template.id}
                exercise={exercise}
                done={completedSet.has(exercise.template.id)}
                highlighted={nextExercise?.template.id === exercise.template.id}
                active={activeExercise?.template.id === exercise.template.id}
                onStart={() => startExercise(exercise)}
                onDone={() => markDone(exercise)}
              />
            ))}
          </ol>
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
                  labels={labels}
                  naming={naming}
                  onClick={() => setSelectedSegment(segment.index)}
                />
              );
            })}
          </div>
          {focusSegment && (
            <Button
              variant="link"
              className="mt-1 h-auto p-0"
              onClick={() => setEditChord(focusSegment.chordIndex)}
            >
              Akkordtyp von{" "}
              {chordSymbol(focusSegment.resolved.root, focusSegment.resolved.quality, naming)}{" "}
              ändern
            </Button>
          )}
        </Panel>

        <Panel title="Tabulatur" className="min-w-0">
          <div className="max-w-full overflow-x-auto overscroll-x-contain pb-1">
            <TabView piece={piece} naming={naming} beat={beat} />
          </div>
          <div className="mt-3">
            <TabLegend />
          </div>
        </Panel>

        <div className="flex flex-wrap justify-center gap-2 pb-6">
          <Button
            variant="secondary"
            className="h-11"
            onClick={() => void leaveTo({ type: "list" })}
          >
            Alle Akkordfolgen
          </Button>
          <Button variant="secondary" className="h-11" onClick={() => setAllExercisesOpen(true)}>
            Alle Übungen
          </Button>
        </div>
      </main>

      <Dialog open={allExercisesOpen} onOpenChange={setAllExercisesOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Alle Übungen</DialogTitle>
            <DialogDescription>
              Übersicht nach Level. Starte eine Übung, danach hakst du die Schritte ab.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-2">
            {exercisePool.map((exercise) => (
              <li
                key={exercise.template.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {exercise.level} · {exercise.template.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {completedSet.has(exercise.template.id)
                      ? "Geschafft"
                      : nextExercise?.template.id === exercise.template.id
                        ? "Als Nächstes"
                        : "Offen"}
                  </p>
                </div>
                <Button
                  className="h-10 shrink-0"
                  variant={activeExercise?.template.id === exercise.template.id ? "secondary" : "default"}
                  onClick={() => startExercise(exercise)}
                >
                  {activeExercise?.template.id === exercise.template.id ? "Läuft" : "Starten"}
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
            {CHORD_QUALITY_IDS.map((quality) => {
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
            <h3 className="text-lg font-semibold">{exercise.template.title}</h3>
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
              {exercise.content.steps.map((step) => (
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
  const steps = exercise.content.steps;
  const remaining = steps.filter((_, index) => !checked[`${exercise.template.id}:${index}`]).length;
  const allChecked = remaining === 0;
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs text-muted-foreground">Hake die Schritte ab, wenn du sie gespielt hast.</p>
      <ol className="space-y-2">
        {steps.map((step, index) => {
          const id = `${exercise.template.id}:${index}`;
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
