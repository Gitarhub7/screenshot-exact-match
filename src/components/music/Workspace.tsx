import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate as useRouterNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Check, Lock } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChordDiagram } from "@/components/music/ChordDiagram";
import { CompactSelect, Panel, Segmented, StateMessage } from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { PracticePlayer, type PlayerSettings, formatDuration } from "@/components/music/PracticePlayer";
import { TabLegend, TabView } from "@/components/music/TabView";
import { useGuitar } from "@/hooks/use-guitar";
import { DEFAULT_KEY_ID, DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import {
  asJson,
  authUserQuery,
  bumpSkillStat,
  errorMessage,
  logPracticeSession,
  repertoireItemQuery,
  saveRepertoireItem,
  templatesQuery,
  updateRepertoireItem,
} from "@/lib/data";
import {
  isFreeExercise,
  levelRingColor,
  nextOpenExercise,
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
import { progressionOptionLabel } from "@/lib/progressions";
import { parseRepertoireContent, parseRepertoireParameters } from "@/lib/repertoire";
import { currentPathWithSearch, rememberReturnTo } from "@/lib/session";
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
  const { data: user, isFetched: authReady } = useQuery(authUserQuery);
  const signedIn = Boolean(user);
  const itemQuery = useQuery({
    ...repertoireItemQuery(search.item ?? ""),
    enabled: signedIn && Boolean(search.item),
  });
  const saved = itemQuery.data ?? null;
  const savedContent = saved ? parseRepertoireContent(saved) : null;
  const savedParameters = saved ? parseRepertoireParameters(saved.parameters) : null;
  const { guitarType, maxFret, naming } = useGuitar(undefined, search.f);

  const progressions = progressionTemplates(templates);
  const defaultTemplate = progressions.find((entry) => entry.template.id === DEFAULT_PROGRESSION_ID);
  const template = progressions.find(
    (entry) =>
      entry.template.id === (search.t ?? savedParameters?.templateId ?? DEFAULT_PROGRESSION_ID),
  );
  const content =
    decodeProgression(search.c) ?? savedContent ?? template?.content ?? defaultTemplate?.content ?? null;
  const ranked = rankExercises(targetExercises(templates), phrasingExercises(templates));

  const [selectedSegment, setSelectedSegment] = useState(0);
  const [beat, setBeat] = useState<number | null>(null);
  const [labels, setLabels] = useState<LabelMode>("notes");
  const [layers, setLayers] = useState<FretboardLayers>(DEFAULT_FRETBOARD_LAYERS);
  const [activeExercise, setActiveExercise] = useState<RankedExercise | null>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const [leaveTarget, setLeaveTarget] = useState<
    { type: "list" } | { type: "template"; id: string } | null
  >(null);
  const [elapsed, setElapsed] = useState(0);
  const [loggedAt, setLoggedAt] = useState(0);
  const [saveOpen, setSaveOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [editChord, setEditChord] = useState<number | null>(null);
  const [saveTitle, setSaveTitle] = useState("");
  const [player, setPlayer] = useState<PlayerSettings>({
    bpm: clampBpm(search.bpm ?? 90),
    meter: search.m ?? "4/4",
    barsPerChord: search.len === 2 ? 2 : 1,
    countInBars: 1,
  });

  useEffect(() => {
    setCompleted(readCompletedExercises(user?.id ?? null));
  }, [user?.id]);

  useEffect(() => {
    if (!savedParameters) return;
    setPlayer((state) => ({
      ...state,
      bpm: search.bpm ?? savedParameters.bpm,
      meter: search.m ?? savedParameters.meter,
      barsPerChord: search.len === 2 ? 2 : search.len === 1 ? 1 : savedParameters.barsPerChord,
    }));
  }, [savedParameters, search.bpm, search.m, search.len]);

  const mode = content?.mode ?? "minor";
  const parsedKey = parseKeyId(search.k ?? saved?.key ?? (search.t || search.c ? undefined : DEFAULT_KEY_ID));
  const key = parsedKey
    ? keyFromPc(notePc(parsedKey.tonic), mode)
    : keyFromPc(mode === "major" ? 0 : 9, mode);
  const variant: Variant = search.v ?? savedParameters?.variant ?? "basis";
  const position = clampPosition(
    search.p ?? saved?.position ?? DEFAULT_POSITION[variant][guitarType],
    maxFret,
  );
  const overrides = useMemo(
    () => decodeOverrides(search.ov ?? savedParameters?.overrides ?? undefined),
    [search.ov, savedParameters?.overrides],
  );
  const hasManualChordChanges =
    Boolean(search.ov) && (search.ov ?? "") !== (savedParameters?.overrides ?? "");
  const completedSet = useMemo(() => new Set(completed), [completed]);
  const nextExercise = nextOpenExercise(ranked, completedSet, signedIn);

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

  const title = search.n ?? saved?.title ?? template?.template.title ?? "Akkordfolge";
  const variantInfo = VARIANTS.find((entry) => entry.id === variant);

  const leaveTo = async (target: { type: "list" } | { type: "template"; id: string }) => {
    if (target.type === "list") {
      await routerNavigate({ to: "/akkordfolgen" });
      return;
    }
    onSearch({ t: target.id, c: undefined, ov: undefined, item: undefined, n: undefined, k: search.k });
  };

  const requestLeave = (target: { type: "list" } | { type: "template"; id: string }) => {
    if (hasManualChordChanges) setLeaveTarget(target);
    else void leaveTo(target);
  };

  const askLogin = () => {
    rememberReturnTo(currentPathWithSearch());
    setLoginOpen(true);
  };

  const parameters = () => ({
    variant,
    meter: player.meter,
    barsPerChord: player.barsPerChord,
    bpm: player.bpm,
    overrides: search.ov ?? null,
    templateId: template?.template.id ?? null,
  });

  const save = useMutation({
    mutationFn: async (name: string) => {
      if (!content) throw new Error("Keine Akkordfolge");
      const row = {
        type: "progression",
        title: name,
        key: keyId(key),
        guitar_type: guitarType,
        position,
        parameters: asJson(parameters()),
        content: asJson(content),
      };
      return search.item ? updateRepertoireItem(search.item, row) : saveRepertoireItem(row);
    },
    onSuccess: async (item) => {
      await queryClient.invalidateQueries({ queryKey: ["repertoire"] });
      setSaveOpen(false);
      toast.success(`„${item.title}“ ist in deinem Repertoire.`);
      const pendingLeave = leaveTarget;
      setLeaveTarget(null);
      if (pendingLeave) {
        await leaveTo(pendingLeave);
        return;
      }
      onSearch({ item: item.id, n: item.title });
    },
    onError: (error) => toast.error(`Speichern fehlgeschlagen: ${errorMessage(error)}`),
  });

  const log = useMutation({
    mutationFn: () =>
      logPracticeSession({
        title,
        key: keyId(key),
        guitar_type: guitarType,
        tempo_bpm: player.bpm,
        duration_seconds: Math.round(elapsed - loggedAt),
        repertoire_item_id: search.item ?? null,
        template_id: template?.template.id ?? null,
      }),
    onSuccess: async () => {
      setLoggedAt(elapsed);
      await queryClient.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Übung eingetragen. Gut gemacht!");
    },
    onError: (error) => toast.error(`Eintragen fehlgeschlagen: ${errorMessage(error)}`),
  });

  if (search.item && signedIn && itemQuery.isLoading) {
    return (
      <StateMessage title="Repertoire wird geladen" text="Der gespeicherte Eintrag wird geöffnet." />
    );
  }

  if (!content || !piece) {
    return (
      <StateMessage title="Diese Akkordfolge gibt es nicht" text="Wähle eine Vorlage aus der Übersicht.">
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
  const rawMarkers = activeTarget
    ? focus.markers
    : focus.markers.map((marker) => ({ ...marker, target: false }));
  const fretMarkers = filterFretMarkers(rawMarkers, {
    ...layers,
    target: layers.target && Boolean(activeTarget),
  });
  const chordLine = piece.segments
    .map((segment) => chordSymbol(segment.resolved.root, segment.resolved.quality, naming))
    .join(" – ");
  const nextSegment =
    piece.segments.find(
      (segment) =>
        segment.index > focusIndex && segment.chordIndex !== piece.segments[focusIndex]?.chordIndex,
    ) ?? piece.segments.find((segment) => segment.chordIndex !== piece.segments[focusIndex]?.chordIndex);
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

  return (
    <div className="min-h-screen pb-24 md:pb-8">
      <AppHeader />
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Select
            value={template?.template.id ?? ""}
            onValueChange={(id) => {
              if (id && id !== template?.template.id) requestLeave({ type: "template", id });
            }}
          >
            <SelectTrigger className="h-11 w-full sm:max-w-md" aria-label="Akkordfolge wechseln">
              <SelectValue placeholder="Akkordfolge wählen" />
            </SelectTrigger>
            <SelectContent>
              {(["major", "minor"] as const).map((group) => (
                <SelectGroup key={group}>
                  <SelectLabel>{group === "major" ? "Dur" : "Moll"}</SelectLabel>
                  {progressions
                    .filter((entry) => entry.content.mode === group)
                    .map((entry) => (
                      <SelectItem key={entry.template.id} value={entry.template.id}>
                        {progressionOptionLabel(entry.content)}
                      </SelectItem>
                    ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-2xl font-semibold sm:text-3xl">{chordLine}</p>
          <Button
            className="h-11 shrink-0"
            disabled={save.isPending}
            onClick={() => {
              if (!signedIn) {
                askLogin();
                return;
              }
              if (search.item) save.mutate(title);
              else {
                setSaveTitle(`${title} in ${formatKey(key, naming)} (${variantInfo?.label ?? ""})`);
                setSaveOpen(true);
              }
            }}
          >
            {search.item ? "Änderungen speichern" : "Im Repertoire speichern"}
          </Button>
        </div>

        <div
          data-testid="constraints"
          className="flex flex-wrap gap-3 rounded-lg border border-border bg-card px-4 py-3"
        >
          <CompactSelect
            label="Tonart"
            value={keyId(key)}
            onChange={(next) => onSearch({ k: next })}
            options={allKeys(mode).map((entry) => ({
              value: keyId(entry),
              label: formatKey(entry, naming),
            }))}
          />
          <CompactSelect
            label="Lage"
            value={position}
            onChange={(next) => onSearch({ p: next })}
            options={positions.map((value) => ({
              value,
              label: value === 0 ? "Offen" : `${value}. Bund`,
            }))}
          />
          <CompactSelect
            label="Höchster Bund"
            value={maxFret}
            onChange={(next) => onSearch({ f: next, p: clampPosition(position, next) })}
            options={maxFretOptions.map((value) => ({ value, label: String(value) }))}
          />
          <CompactSelect
            label="Variante"
            value={variant}
            onChange={(next) => onSearch({ v: next, p: undefined })}
            options={VARIANTS.map((entry) => ({ value: entry.id, label: entry.label }))}
          />
        </div>

        <Panel
          title={
            focusSegment
              ? `Griffbrett · ${chordSymbol(focusSegment.resolved.root, focusSegment.resolved.quality, naming)}`
              : "Griffbrett"
          }
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Segmented
              label="Beschriftung"
              value={labels}
              onChange={setLabels}
              options={[
                { value: "notes", label: "Notennamen" },
                { value: "intervals", label: "Intervalle" },
              ]}
            />
            {(
              [
                ["scale", "Skalentöne"],
                ["chord", "Akkordtöne"],
                ["target", "Zielton"],
                ["played", "Gegriffene Töne"],
              ] as const
            ).map(([id, label]) => (
              <Button
                key={id}
                type="button"
                variant={layers[id] ? "default" : "secondary"}
                className="h-11"
                aria-pressed={layers[id]}
                onClick={() => setLayers((state) => ({ ...state, [id]: !state[id] }))}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="min-w-0">
              <Fretboard
                markers={fretMarkers}
                lowFret={focus.lowFret}
                highFret={focus.highFret}
                naming={naming}
                label="Griffbrett mit Akkordtönen und Zielton"
              />
              <div className="mt-3">
                <FretboardLegend
                  withScale={layers.scale}
                  withChord={layers.chord}
                  withPlayed={layers.played}
                  withTarget={layers.target && Boolean(activeTarget)}
                />
              </div>
              <div className="mt-4">
                <p className="mb-2 text-xs text-muted-foreground">Aktuelle Akkordfolge</p>
                <ol className="flex flex-wrap gap-1.5">
                  {piece.segments.map((segment) => {
                    const name = chordSymbol(segment.resolved.root, segment.resolved.quality, naming);
                    const current = segment.index === focusIndex;
                    const next = nextSegment?.index === segment.index && !current;
                    return (
                      <li key={segment.index}>
                        <button
                          type="button"
                          onClick={() => setSelectedSegment(segment.index)}
                          className={
                            current
                              ? "min-h-11 rounded-lg border border-primary bg-primary px-3 text-sm font-semibold text-primary-foreground"
                              : next
                                ? "min-h-11 rounded-lg border border-played bg-secondary px-3 text-sm font-semibold"
                                : "min-h-11 rounded-lg border border-border bg-secondary px-3 text-sm"
                          }
                        >
                          {name}
                          {current ? " · jetzt" : next ? " · als Nächstes" : ""}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
            {activeExercise && (
              <aside className="rounded-lg border border-border bg-accent/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Aktive Übung
                </p>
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
        </Panel>

        <Panel title="Griffbilder">
          <div className="flex gap-3 overflow-x-auto pb-2">
            {piece.segments.map((segment) => (
              <ChordDiagram
                key={segment.index}
                voicing={segment.voicing}
                root={segment.resolved.root}
                quality={segment.resolved.quality}
                name={chordSymbol(segment.resolved.root, segment.resolved.quality, naming)}
                caption={romanNumeral(segment.chord, mode)}
                active={segment.index === focusIndex}
                onClick={() => setSelectedSegment(segment.index)}
              />
            ))}
          </div>
          {focusSegment && (
            <Button
              variant="link"
              className="mt-1 h-auto p-0"
              onClick={() => setEditChord(focusSegment.chordIndex)}
            >
              Akkordtyp von{" "}
              {chordSymbol(focusSegment.resolved.root, focusSegment.resolved.quality, naming)} ändern
            </Button>
          )}
        </Panel>

        <Panel title="Tabulatur">
          <div className="overflow-x-auto pb-1">
            <TabView piece={piece} naming={naming} beat={beat} />
          </div>
          <div className="mt-3">
            <TabLegend />
          </div>
        </Panel>

        <Panel title="Üben mit Begleitloop">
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
              {unlogged >= 5 && (
                <p className="text-sm text-muted-foreground">
                  {formatDuration(unlogged)} bei {player.bpm} BPM
                </p>
              )}
            </div>
          )}
        </Panel>

        <Panel title="Übungen">
          <ol className="space-y-3">
            {ranked.map((exercise) => {
              const locked = authReady && !signedIn && !isFreeExercise(exercise, ranked);
              const done = completedSet.has(exercise.template.id);
              const highlighted = nextExercise?.template.id === exercise.template.id;
              const active = activeExercise?.template.id === exercise.template.id;
              return (
                <li
                  key={exercise.template.id}
                  className={
                    highlighted
                      ? "rounded-xl border border-primary bg-accent/30 p-4"
                      : "rounded-xl border border-border p-4"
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
                        {locked && (
                          <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                            <Lock className="size-4" /> Nach Anmeldung
                          </span>
                        )}
                        {highlighted && !done && (
                          <span className="text-sm font-semibold text-primary">Als Nächstes</span>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{exercise.instruction}</p>
                      <ExerciseSteps
                        exercise={exercise}
                        disabled={locked}
                        done={done}
                        onDone={() => markDone(exercise)}
                      />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          className="h-11"
                          variant={active ? "secondary" : "default"}
                          disabled={locked}
                          onClick={() => setActiveExercise(exercise)}
                        >
                          {active ? "Übung läuft" : "Übung starten"}
                        </Button>
                        {locked && (
                          <Button variant="secondary" className="h-11" onClick={askLogin}>
                            Anmelden zum Freischalten
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </Panel>

        <div className="flex justify-center pb-6">
          <Button
            variant="secondary"
            className="h-11"
            onClick={() => requestLeave({ type: "list" })}
          >
            Alle Akkordfolgen
          </Button>
        </div>
      </main>

      <AlertDialog
        open={leaveTarget !== null && !saveOpen}
        onOpenChange={(open) => {
          if (!open && !saveOpen) setLeaveTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Akkordänderungen speichern?</AlertDialogTitle>
            <AlertDialogDescription>
              Du hast Akkordtypen geändert. Sollen sie im Repertoire gespeichert werden, bevor du
              die Akkordfolge wechselst?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <Button
              variant="secondary"
              className="h-11"
              onClick={() => {
                const target = leaveTarget;
                setLeaveTarget(null);
                if (target) void leaveTo(target);
              }}
            >
              Ohne Speichern wechseln
            </Button>
            <AlertDialogAction
              onClick={() => {
                if (!signedIn) {
                  askLogin();
                  return;
                }
                if (search.item) save.mutate(title);
                else {
                  setSaveTitle(`${title} in ${formatKey(key, naming)} (${variantInfo?.label ?? ""})`);
                  setSaveOpen(true);
                }
              }}
            >
              Speichern
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={loginOpen} onOpenChange={setLoginOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Zum Speichern anmelden</DialogTitle>
            <DialogDescription>
              Üben geht ohne Konto. Speichern, Fortschritt und persönliche Einstellungen brauchen
              eine Anmeldung. Deine aktuelle Auswahl bleibt in der Adresse erhalten.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setLoginOpen(false)}>
              Weiter üben
            </Button>
            <Button asChild>
              <Link to="/auth">Anmelden</Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Im Repertoire speichern</DialogTitle>
            <DialogDescription>
              Gespeichert werden Tonart, Variante, Lage und Tempo.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (saveTitle.trim()) save.mutate(saveTitle.trim());
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="save-title">Name</Label>
              <Input
                id="save-title"
                className="h-11"
                value={saveTitle}
                onChange={(e) => setSaveTitle(e.target.value)}
                maxLength={120}
                required
              />
            </div>
            <DialogFooter>
              <Button type="submit" className="h-11" disabled={save.isPending}>
                {save.isPending ? "Wird gespeichert …" : "Speichern"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={editChord !== null} onOpenChange={(open) => !open && setEditChord(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Akkordtyp ändern</DialogTitle>
            <DialogDescription>
              Deine Änderung gilt für diesen Akkord in allen Tonarten und wird mit dem Repertoire
              gespeichert.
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

function ExerciseSteps({
  exercise,
  disabled,
  done,
  onDone,
}: {
  exercise: RankedExercise;
  disabled: boolean;
  done: boolean;
  onDone: () => Promise<void>;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const steps = exercise.content.steps;
  const allChecked = steps.every((_, index) => checked[`${exercise.template.id}:${index}`]);
  return (
    <div className="mt-3 space-y-2">
      <ol className="space-y-2">
        {steps.map((step, index) => {
          const id = `${exercise.template.id}:${index}`;
          return (
            <li key={id} className="flex min-h-9 items-start gap-3">
              <Checkbox
                id={id}
                className="mt-0.5 size-5"
                checked={checked[id] === true}
                disabled={disabled}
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
          disabled={disabled || !allChecked}
          onClick={() => {
            void onDone().catch((error) => {
              toast.error(`Konnte nicht gespeichert werden: ${errorMessage(error)}`);
            });
          }}
        >
          {allChecked ? "Übung abhaken" : `Noch ${steps.filter((_, i) => !checked[`${exercise.template.id}:${i}`]).length} Schritte`}
        </Button>
      )}
    </div>
  );
}
