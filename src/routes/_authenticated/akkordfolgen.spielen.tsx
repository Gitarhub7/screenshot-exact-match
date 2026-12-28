import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate as useRouterNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Check } from "lucide-react";
import { toast } from "sonner";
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
import {
  ConstraintBar,
  GuitarTypeSwitch,
  KeyPicker,
  Panel,
  Segmented,
  StateMessage,
} from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import {
  PracticePlayer,
  type PlayerSettings,
  formatDuration,
} from "@/components/music/PracticePlayer";
import { TabLegend, TabView } from "@/components/music/TabView";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import {
  asJson,
  bumpSkillStat,
  errorMessage,
  logPracticeSession,
  repertoireItemQuery,
  saveRepertoireItem,
  templatesQuery,
  updateRepertoireItem,
} from "@/lib/data";
import { parseRepertoireContent, parseRepertoireParameters } from "@/lib/repertoire";
import {
  type Parsed,
  phrasingExercises,
  progressionTemplates,
  targetExercises,
} from "@/lib/templates";
import {
  compact,
  decodeOverrides,
  decodeProgression,
  encodeOverrides,
  encodeProgression,
  isVariant,
  num,
  str,
} from "@/lib/workspace-params";
import type { ExerciseContent } from "@/music/core/content";
import {
  type Meter,
  type Variant,
  METER_IDS,
  VARIANTS,
  clampBpm,
  romanNumeral,
} from "@/music/core/progression";
import {
  CHORD_QUALITIES,
  CHORD_QUALITY_IDS,
  type ChordQuality,
  type ChordToneRole,
  chordSymbol,
  formatKey,
  isChordQuality,
  keyFromPc,
  keyId,
  notePc,
  parseKeyId,
} from "@/music/core/theory";
import {
  availablePositions,
  clampPosition,
  isGuitarType,
  positionLabel,
  type GuitarType,
} from "@/music/guitar/fretboard";
import { DEFAULT_POSITION, realizeProgression } from "@/music/guitar/realize";
import { type LabelMode, chordFocus } from "@/music/guitar/tab";

interface Search {
  t?: string | undefined;
  c?: string | undefined;
  k?: string | undefined;
  v?: Variant | undefined;
  p?: number | undefined;
  g?: GuitarType | undefined;
  ov?: string | undefined;
  item?: string | undefined;
  n?: string | undefined;
  bpm?: number | undefined;
  m?: Meter | undefined;
  len?: number | undefined;
}

export const Route = createFileRoute("/_authenticated/akkordfolgen/spielen")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const v = search["v"];
    const g = search["g"];
    const m = search["m"];
    return compact({
      t: str(search["t"]),
      c: str(search["c"]),
      k: str(search["k"]),
      v: isVariant(v) ? v : undefined,
      p: num(search["p"]),
      g: isGuitarType(g) ? g : undefined,
      ov: str(search["ov"]),
      item: str(search["item"]),
      n: str(search["n"]),
      bpm: num(search["bpm"]),
      m: METER_IDS.includes(m as Meter) ? (m as Meter) : undefined,
      len: num(search["len"]),
    });
  },
  head: () => ({ meta: [{ title: `Akkordfolge üben – ${APP_NAME}` }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(templatesQuery),
  component: Workspace,
  errorComponent: () => (
    <StateMessage
      title="Die Übung konnte nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
  notFoundComponent: () => <StateMessage title="Nicht gefunden" />,
});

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

function ExerciseCard({
  kind,
  exercises,
  selected,
  onSelect,
  detail,
  active,
  onStart,
  onDone,
}: {
  kind: string;
  exercises: Parsed<ExerciseContent>[];
  selected: Parsed<ExerciseContent> | undefined;
  onSelect: (id: string) => void;
  detail?: string;
  active: boolean;
  onStart: () => void;
  onDone: () => Promise<void>;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState<string | null>(null);
  if (!selected) return <StateMessage title={`Keine ${kind} vorhanden`} />;
  const steps = selected.content.steps;
  const allChecked = steps.every((_, index) => checked[`${selected.template.id}:${index}`]);
  const isDone = done === selected.template.id;
  return (
    <div className="space-y-4">
      <Select value={selected.template.id} onValueChange={onSelect}>
        <SelectTrigger className="h-11" aria-label={`${kind} wählen`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {exercises.map((entry) => (
            <SelectItem key={entry.template.id} value={entry.template.id}>
              {entry.template.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-sm text-muted-foreground">{selected.template.description}</p>
      {detail && <p className="rounded-lg bg-accent px-3 py-2 text-sm font-medium">{detail}</p>}
      <Button className="h-11" variant={active ? "secondary" : "default"} onClick={onStart}>
        {active ? "Übung läuft" : "Übung starten"}
      </Button>
      <ol className="space-y-2">
        {steps.map((step, index) => {
          const id = `${selected.template.id}:${index}`;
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
      {isDone ? (
        <p role="status" className="flex items-center gap-2 text-sm font-semibold text-success">
          <Check className="size-4" /> Geschafft – in deinem Fortschritt gezählt.
        </p>
      ) : (
        <Button
          variant="secondary"
          className="h-11"
          disabled={!allChecked}
          onClick={async () => {
            try {
              await onDone();
              setDone(selected.template.id);
            } catch (error) {
              toast.error(`Konnte nicht gespeichert werden: ${errorMessage(error)}`);
            }
          }}
        >
          {allChecked
            ? "Übung abschließen"
            : `Noch ${steps.filter((_, i) => !checked[`${selected.template.id}:${i}`]).length} Schritte`}
        </Button>
      )}
    </div>
  );
}

function Workspace() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data: templates } = useSuspenseQuery(templatesQuery);
  const itemQuery = useQuery({
    ...repertoireItemQuery(search.item ?? ""),
    enabled: Boolean(search.item),
  });
  const saved = itemQuery.data ?? null;
  const savedContent = saved ? parseRepertoireContent(saved) : null;
  const savedParameters = saved ? parseRepertoireParameters(saved.parameters) : null;
  const { guitarType, maxFret, naming } = useGuitar(
    search.g ?? (saved && isGuitarType(saved.guitar_type) ? saved.guitar_type : undefined),
  );

  const progressions = progressionTemplates(templates);
  const template = progressions.find(
    (entry) => entry.template.id === (search.t ?? savedParameters?.templateId ?? undefined),
  );
  const content = decodeProgression(search.c) ?? savedContent ?? template?.content ?? null;
  const targets = targetExercises(templates);
  const phrasings = phrasingExercises(templates);

  const [targetId, setTargetId] = useState<string | null>(null);
  const [phrasingId, setPhrasingId] = useState<string | null>(null);
  const [selectedSegment, setSelectedSegment] = useState(0);
  const [beat, setBeat] = useState<number | null>(null);
  const [labels, setLabels] = useState<LabelMode>("notes");
  const [activeExercise, setActiveExercise] = useState<{
    kind: "target" | "phrasing";
    id: string;
  } | null>(null);
  const [leaveTarget, setLeaveTarget] = useState<
    { type: "list" } | { type: "template"; id: string } | null
  >(null);
  const routerNavigate = useRouterNavigate();
  const [elapsed, setElapsed] = useState(0);
  const [loggedAt, setLoggedAt] = useState(0);
  const [saveOpen, setSaveOpen] = useState(false);
  const [editChord, setEditChord] = useState<number | null>(null);
  const [player, setPlayer] = useState<PlayerSettings>({
    bpm: clampBpm(search.bpm ?? 90),
    meter: search.m ?? "4/4",
    barsPerChord: search.len === 2 ? 2 : 1,
    countInBars: 1,
  });

  useEffect(() => {
    if (!savedParameters) return;
    setPlayer((state) => ({
      ...state,
      bpm: search.bpm ?? savedParameters.bpm,
      meter: search.m ?? savedParameters.meter,
      barsPerChord: search.len === 2 ? 2 : search.len === 1 ? 1 : savedParameters.barsPerChord,
    }));
  }, [savedParameters, search.bpm, search.m, search.len]);

  const mode = content?.mode ?? "major";
  const parsedKey = parseKeyId(search.k ?? saved?.key);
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
  const targetExercise = targets.find((entry) => entry.template.id === targetId) ?? targets[0];
  const phrasingExercise =
    phrasings.find((entry) => entry.template.id === phrasingId) ?? phrasings[0];
  const activeTarget =
    activeExercise?.kind === "target"
      ? (targets.find((entry) => entry.template.id === activeExercise.id) ?? targetExercise)
      : undefined;
  const activePhrasing =
    activeExercise?.kind === "phrasing"
      ? (phrasings.find((entry) => entry.template.id === activeExercise.id) ?? phrasingExercise)
      : undefined;
  const targetRole: ChordToneRole = activeTarget?.content.tone ?? "third";
  const hasManualChordChanges =
    Boolean(search.ov) && (search.ov ?? "") !== (savedParameters?.overrides ?? "");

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
  const [saveTitle, setSaveTitle] = useState("");

  const leaveTo = async (target: { type: "list" } | { type: "template"; id: string }) => {
    if (target.type === "list") {
      await routerNavigate({ to: "/akkordfolgen" });
      return;
    }
    await routerNavigate({
      to: "/akkordfolgen/spielen",
      search: compact({ t: target.id, k: search.k }),
    });
  };

  const requestLeave = (target: { type: "list" } | { type: "template"; id: string }) => {
    if (hasManualChordChanges) setLeaveTarget(target);
    else void leaveTo(target);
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
      await navigate({
        to: ".",
        search: (prev: Search) => ({ ...prev, item: item.id, n: item.title }),
        replace: true,
      });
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

  if (search.item && itemQuery.isLoading) {
    return (
      <StateMessage
        title="Repertoire wird geladen"
        text="Der gespeicherte Eintrag wird geöffnet."
      />
    );
  }

  if (!content || !piece) {
    return (
      <StateMessage
        title="Diese Akkordfolge gibt es nicht"
        text="Wähle eine Vorlage oder gib deine eigene Folge ein."
      >
        <Button asChild>
          <Link to="/akkordfolgen">Zu den Akkordfolgen</Link>
        </Button>
      </StateMessage>
    );
  }

  const update = (patch: Partial<Search>) =>
    void navigate({
      to: ".",
      search: (prev: Search) => compact({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });

  const playingSegment =
    beat === null
      ? null
      : piece.segments.find((s) => beat >= s.start && beat < s.start + s.duration);
  const focusIndex = playingSegment
    ? playingSegment.index
    : Math.min(selectedSegment, piece.segments.length - 1);
  const focusSegment = piece.segments[focusIndex];
  const focus = chordFocus(piece, focusIndex, { labels, naming, targetRole });
  const fretMarkers = activeTarget
    ? focus.markers
    : focus.markers.map((marker) => ({ ...marker, target: false }));
  const romanLine = content.chords.map((chord) => romanNumeral(chord, mode)).join(" – ");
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
  const variantInfo = VARIANTS.find((entry) => entry.id === variant);
  const editing = editChord === null ? undefined : content.chords[editChord];

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          onClick={() => requestLeave({ type: "list" })}
        >
          <ArrowLeft className="size-4" /> Alle Akkordfolgen
        </button>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <h1 className="text-3xl font-semibold sm:text-4xl">{romanLine}</h1>
              <Select
                value={template?.template.id ?? ""}
                onValueChange={(id) => {
                  if (id && id !== template?.template.id) requestLeave({ type: "template", id });
                }}
              >
                <SelectTrigger className="h-11 w-full sm:w-72" aria-label="Akkordfolge wechseln">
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
                            {entry.content.chords
                              .map((chord) => romanNumeral(chord, entry.content.mode))
                              .join(" – ")}
                          </SelectItem>
                        ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="mt-1 text-lg font-medium">{chordLine}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {title !== romanLine ? `${title} · ` : ""}
              {formatKey(key, naming)}
            </p>
          </div>
          <Button
            className="h-11 shrink-0"
            disabled={save.isPending}
            onClick={() => {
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
      </div>

      <ConstraintBar
        keyLabel={formatKey(key, naming)}
        guitarType={guitarType}
        position={position}
        tempo={player.bpm}
        maxFret={maxFret}
      />

      <Panel>
        <div className="space-y-5">
          <div>
            <p className="mb-1.5 text-xs text-muted-foreground">Tonart</p>
            <KeyPicker
              value={key}
              mode={mode}
              naming={naming}
              onChange={(next) => update({ k: keyId(next) })}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs text-muted-foreground">Variante</p>
              <Segmented
                label="Variante"
                value={variant}
                onChange={(next) => update({ v: next, p: undefined })}
                options={VARIANTS.map((entry) => ({
                  value: entry.id,
                  label: entry.label,
                  hint: entry.hint,
                }))}
              />
              <p className="mt-2 text-sm text-muted-foreground">{variantInfo?.hint}</p>
            </div>
            <div>
              <p className="mb-1.5 text-xs text-muted-foreground">Gitarre</p>
              <GuitarTypeSwitch value={guitarType} onChange={(next) => update({ g: next })} />
              <p className="mt-2 text-sm text-muted-foreground">
                Die Idee bleibt – Lage und Griffe passen sich an, nichts über Bund {maxFret}.
              </p>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-muted-foreground">Lage</p>
            <Segmented
              label="Lage"
              value={position}
              onChange={(next) => update({ p: next })}
              options={positions.map((value) => ({
                value,
                label: value === 0 ? "Offen" : `${value}. Bund`,
                hint: positionLabel(value),
              }))}
            />
          </div>
        </div>
      </Panel>

      <Panel
        title="Griffbilder"
        hint="Tippe auf einen Akkord, um ihn auf dem Griffbrett zu sehen. Die Zahlen sind die Intervalle im Akkord."
      >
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

      <Panel
        title="Tabulatur"
        hint="Mit Notenwerten unter jedem Anschlag. Der markierte Ton ist der Zielton der Phrase."
      >
        <div className="overflow-x-auto pb-1">
          <TabView piece={piece} naming={naming} beat={beat} />
        </div>
        <div className="mt-3">
          <TabLegend />
        </div>
      </Panel>

      <Panel
        title={
          focusSegment
            ? `Griffbrett · ${chordSymbol(focusSegment.resolved.root, focusSegment.resolved.quality, naming)}`
            : "Griffbrett"
        }
        {...(activeTarget
          ? {
              hint: `Zielton für den nächsten Wechsel: ${targetToneCaption(targetRole, focus.targetLabel)} (${focus.targetLabel}) = ${focus.targetNote}.`,
            }
          : {})}
      >
        <div className="mb-3">
          <Segmented
            label="Beschriftung"
            value={labels}
            onChange={setLabels}
            options={[
              { value: "notes", label: "Notennamen" },
              { value: "intervals", label: "Intervalle" },
            ]}
          />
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
          <FretboardLegend withTarget={Boolean(activeTarget)} />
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
          {(activeTarget || activePhrasing) && (
            <aside className="rounded-lg border border-border bg-accent/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Aktive Übung
              </p>
              <h3 className="mt-2 text-lg font-semibold">
                {(activeTarget ?? activePhrasing)?.template.title}
              </h3>
              <p className="mt-2 text-sm">
                {(activeTarget ?? activePhrasing)?.template.description}
              </p>
              {activeTarget && (
                <p className="mt-2 text-sm font-medium">
                  Auf dem Griffbrett pulsiert jeweils die{" "}
                  {targetToneCaption(targetRole, focus.targetLabel)} des nächsten Akkords.
                </p>
              )}
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
                {(activeTarget ?? activePhrasing)?.content.steps.map((step) => (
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

      <Panel
        title="Üben mit Begleit-Loop"
        hint="Der Loop wird live aus den Noten erzeugt – in jeder Tonart und jedem Tempo."
      >
        <PracticePlayer
          piece={piece}
          settings={player}
          onSettings={(patch) => setPlayer((state) => ({ ...state, ...patch }))}
          onBeat={setBeat}
          onElapsed={setElapsed}
        />
        <div className="mt-5 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center">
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
              ? `${formatDuration(unlogged)} bei ${player.bpm} BPM in ${formatKey(key, naming)} – stoppe den Loop und trage es ein.`
              : "Spiele mindestens ein paar Takte mit, dann kannst du die Übung in dein Protokoll eintragen."}
          </p>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Zielton-Übung">
          <ExerciseCard
            kind="Zielton-Übung"
            exercises={targets}
            selected={targetExercise}
            onSelect={setTargetId}
            detail={`Auf dem Griffbrett pulsiert jeweils die ${ROLE_LABEL[targetExercise?.content.tone ?? "third"]} des nächsten Akkords.`}
            active={activeExercise?.kind === "target" && activeExercise.id === targetExercise?.template.id}
            onStart={() => {
              if (!targetExercise) return;
              setTargetId(targetExercise.template.id);
              setActiveExercise({ kind: "target", id: targetExercise.template.id });
            }}
            onDone={() => bumpSkillStat("target_note", targetExercise?.content.tone ?? "third")}
          />
        </Panel>
        <Panel title="Phrasierungs-Übung">
          <ExerciseCard
            kind="Phrasierungs-Übung"
            exercises={phrasings}
            selected={phrasingExercise}
            onSelect={setPhrasingId}
            active={
              activeExercise?.kind === "phrasing" &&
              activeExercise.id === phrasingExercise?.template.id
            }
            onStart={() => {
              if (!phrasingExercise) return;
              setPhrasingId(phrasingExercise.template.id);
              setActiveExercise({ kind: "phrasing", id: phrasingExercise.template.id });
            }}
            onDone={() => bumpSkillStat("technique", "phrasing")}
          />
        </Panel>
      </div>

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

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Im Repertoire speichern</DialogTitle>
            <DialogDescription>
              Gespeichert werden Tonart, Variante, Lage, Gitarre und Tempo. Du kannst später
              transponieren.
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
                    update({ ov: encodeOverrides({ ...overrides, [editChord]: quality }) });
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
                  update({ ov: encodeOverrides(next) });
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
