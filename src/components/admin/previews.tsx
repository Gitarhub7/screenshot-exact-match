import { useMemo, useState } from "react";
import { LevelRing } from "@/components/admin/fields";
import { ChordDiagram } from "@/components/music/ChordDiagram";
import { CompactSelect, Panel, Segmented, StateMessage } from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { FretboardExerciseCard } from "@/components/music/FretboardExerciseCard";
import { useGuitar } from "@/hooks/use-guitar";
import { type ExerciseForm, TONES, TONE_LABELS, toInt } from "@/lib/admin/model";
import { DEFAULT_FRETBOARD_LAYERS, filterFretMarkers } from "@/lib/fretboard-layers";
import {
  type FretboardExercise,
  exerciseIntervalLabel,
  exerciseSemitones,
  stringWalkFrets,
} from "@/lib/fretboard-exercises";
import { decodeProgression, encodeProgression } from "@/lib/workspace-params";
import {
  VARIANTS,
  type ProgressionContent,
  type Variant,
  buildPlan,
  chordSpecSymbol,
  romanNumeral,
} from "@/music/core/progression";
import {
  CHORD_QUALITY_IDS,
  INTERVAL_NAMES,
  SCALE_IDS,
  type ChordQuality,
  type ChordToneRole,
  type IntervalName,
  type Key,
  type Mode,
  type Naming,
  type ScaleId,
  chordSymbol,
  formatKey,
  formatNote,
  keyFromPc,
  mod,
} from "@/music/core/theory";
import {
  GUITAR_TYPES,
  GUITAR_TYPE_IDS,
  type GuitarType,
  STRING_COUNT,
  availablePositions,
  clampPosition,
  pcAt,
  pitchAt,
  positionLabel,
  positionWindow,
  stringName,
} from "@/music/guitar/fretboard";
import { DEFAULT_POSITION, type RealizedPiece, realizeProgression } from "@/music/guitar/realize";
import { type FretMarker, chordFocus, scaleMarkers } from "@/music/guitar/tab";
import { voicingFor } from "@/music/guitar/voicings";

function useRealized(
  content: ProgressionContent | null,
  pc: number,
  variant: Variant,
  maxFret: number,
  position: number,
): RealizedPiece | null {
  const encoded = content ? encodeProgression(content) : undefined;
  return useMemo(() => {
    const decoded = decodeProgression(encoded);
    if (!decoded) return null;
    try {
      return realizeProgression(decoded, keyFromPc(pc, decoded.mode), {
        variant,
        meter: "4/4",
        barsPerChord: 1,
        maxFret,
        position,
      });
    } catch {
      return null;
    }
  }, [encoded, pc, variant, maxFret, position]);
}

function KeySelect({
  pc,
  mode,
  naming,
  onChange,
}: {
  pc: number;
  mode: Mode;
  naming: Naming;
  onChange: (pc: number) => void;
}) {
  return (
    <CompactSelect
      className="w-32"
      label="Vorschau: Tonart"
      value={pc}
      onChange={onChange}
      options={Array.from({ length: 12 }, (_, value) => ({
        value,
        label: formatKey(keyFromPc(value, mode), naming),
      }))}
    />
  );
}

function GuitarSelect({
  value,
  onChange,
}: {
  value: GuitarType;
  onChange: (value: GuitarType) => void;
}) {
  return (
    <CompactSelect
      className="w-40"
      label="Vorschau: Gitarre"
      value={value}
      onChange={onChange}
      options={GUITAR_TYPE_IDS.map((id) => ({ value: id, label: GUITAR_TYPES[id].label }))}
    />
  );
}

function PositionSelect({
  value,
  maxFret,
  whole,
  onChange,
}: {
  value: number | null;
  maxFret: number;
  whole: boolean;
  onChange: (value: number | null) => void;
}) {
  const options = availablePositions(maxFret).map((position) => ({
    value: position,
    label: positionLabel(position),
  }));
  return (
    <CompactSelect
      className="w-36"
      label="Vorschau: Lage"
      value={value ?? -1}
      onChange={(next) => onChange(next === -1 ? null : next)}
      options={whole ? [...options, { value: -1, label: "Ganzes Brett" }] : options}
    />
  );
}

function PieceView({
  piece,
  naming,
  targetRole,
}: {
  piece: RealizedPiece;
  naming: Naming;
  targetRole: ChordToneRole | null;
}) {
  const [selected, setSelected] = useState(0);
  const index = Math.min(selected, piece.segments.length - 1);
  const focus = chordFocus(piece, index, {
    labels: "notes",
    naming,
    targetRole: targetRole ?? "third",
  });
  const current = piece.segments[index];
  const name = (segment: RealizedPiece["segments"][number]) =>
    chordSymbol(segment.resolved.root, segment.resolved.quality, naming);
  return (
    <div className="space-y-3">
      {current && (
        <p className="text-sm font-medium">
          Aktueller Akkord: {name(current)}
          {targetRole &&
            ` · Zielton zum nächsten Akkord: ${focus.targetNote} (${focus.targetLabel})`}
        </p>
      )}
      <Fretboard
        markers={filterFretMarkers(focus.markers, {
          ...DEFAULT_FRETBOARD_LAYERS,
          target: targetRole !== null,
        })}
        lowFret={focus.lowFret}
        highFret={focus.highFret}
        naming={naming}
        label="Griffbrett der Vorschau"
      />
      <FretboardLegend withTarget={targetRole !== null} />
      <div className="flex max-w-full gap-3 overflow-x-auto overscroll-x-contain pb-2">
        {piece.segments.map((segment) => (
          <ChordDiagram
            key={segment.index}
            voicing={segment.voicing}
            root={segment.resolved.root}
            quality={segment.resolved.quality}
            name={name(segment)}
            caption={romanNumeral(segment.chord, piece.key.mode)}
            active={segment.index === index}
            naming={naming}
            onClick={() => setSelected(segment.index)}
          />
        ))}
      </div>
    </div>
  );
}

export function ProgressionPreview({
  content,
  mode,
}: {
  content: ProgressionContent | null;
  mode: Mode;
}) {
  const [chosenPc, setChosenPc] = useState<number | null>(null);
  const [variant, setVariant] = useState<Variant>("basis");
  const [guitar, setGuitar] = useState<GuitarType | undefined>();
  const [chosenPosition, setChosenPosition] = useState<number | null>(null);
  const { guitarType, maxFret, naming } = useGuitar(guitar);
  const pc = chosenPc ?? (mode === "major" ? 0 : 9);
  const key = keyFromPc(pc, mode);
  const position = clampPosition(chosenPosition ?? DEFAULT_POSITION[variant][guitarType], maxFret);
  const piece = useRealized(content, pc, variant, maxFret, position);

  return (
    <Panel title="Vorschau" hint="Die Einstellungen hier ändern nur die Vorschau.">
      {!content ? (
        <StateMessage
          title="Noch keine Vorschau"
          text="Gib eine gültige Formel mit mindestens zwei Akkorden ein."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <KeySelect pc={pc} mode={mode} naming={naming} onChange={setChosenPc} />
            <GuitarSelect value={guitarType} onChange={setGuitar} />
            <PositionSelect
              value={position}
              maxFret={maxFret}
              whole={false}
              onChange={setChosenPosition}
            />
          </div>
          <dl className="divide-y divide-border rounded-lg border border-border text-sm">
            {VARIANTS.map((entry) => (
              <div key={entry.id} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:gap-3">
                <dt className="w-28 shrink-0 text-muted-foreground">{entry.label}</dt>
                <dd className="font-semibold" data-testid={`preview-${entry.id}`}>
                  {buildPlan(content, { variant: entry.id, meter: "4/4", barsPerChord: 1 })
                    .segments.map((segment) => chordSpecSymbol(key, segment.chord, naming))
                    .join(" – ")}
                </dd>
              </div>
            ))}
          </dl>
          <Segmented
            label="Variante"
            value={variant}
            onChange={(next) => {
              setVariant(next);
              setChosenPosition(null);
            }}
            options={VARIANTS.map((entry) => ({
              value: entry.id,
              label: entry.label,
              hint: entry.hint,
            }))}
          />
          {piece ? (
            <PieceView piece={piece} naming={naming} targetRole={null} />
          ) : (
            <StateMessage
              title="Kein spielbarer Griff"
              text="Für diese Folge gibt es in dieser Lage keinen spielbaren Griff."
            />
          )}
        </div>
      )}
    </Panel>
  );
}

const SAMPLE: Record<Mode, ProgressionContent> = {
  minor: {
    mode: "minor",
    chords: [
      { root: "1", quality: "m" },
      { root: "b6", quality: "maj" },
      { root: "b3", quality: "maj" },
      { root: "b7", quality: "maj" },
    ],
  },
  major: {
    mode: "major",
    chords: [
      { root: "1", quality: "maj" },
      { root: "5", quality: "maj" },
      { root: "6", quality: "m" },
      { root: "4", quality: "maj" },
    ],
  },
};

const optionalInt = (text: string, min: number, max: number): number | undefined => {
  const value = toInt(text);
  return value >= min && value <= max ? value : undefined;
};

function boardMarkers(
  low: number,
  high: number,
  mode: Mode,
  naming: Naming,
  pick: (pc: number, string: number, fret: number) => Partial<FretMarker> | null,
): FretMarker[] {
  const markers: FretMarker[] = [];
  for (let string = 0; string < STRING_COUNT; string++) {
    for (let fret = low; fret <= high; fret++) {
      const pc = pcAt(string, fret);
      const extra = pick(pc, string, fret);
      if (!extra) continue;
      markers.push({
        string,
        fret,
        midi: pitchAt(string, fret),
        label: formatNote(keyFromPc(pc, mode).tonic, naming),
        kind: "scale",
        played: false,
        target: false,
        ...extra,
      });
    }
  }
  return markers;
}

function toFretboardExercise(form: ExerciseForm, level: number): FretboardExercise {
  const r = form.rules;
  const exercise: FretboardExercise = {
    id: "admin-preview",
    level,
    title: form.title.trim() || "Ohne Titel",
    instruction: form.instruction.trim() || "Noch keine Anleitung.",
    steps: form.steps.map((step) => step.trim()).filter(Boolean),
    kind: form.kind as FretboardExercise["kind"],
  };
  if (INTERVAL_NAMES.includes(r.interval as IntervalName)) {
    exercise.interval = r.interval as IntervalName;
  }
  const semitones = optionalInt(r.semitones, 1, 24);
  if (semitones !== undefined) exercise.semitones = semitones;
  if (r.intervalLabel.trim()) exercise.intervalLabel = r.intervalLabel.trim();
  return exercise;
}

function fretboardView(
  form: ExerciseForm,
  exercise: FretboardExercise,
  key: Key,
  pc: number,
  position: number | null,
  maxFret: number,
  naming: Naming,
): { prompt: string; markers: FretMarker[]; low: number; high: number } {
  const [low, high] = position === null ? [0, maxFret] : positionWindow(position, maxFret);
  const note = (value: number) => formatNote(keyFromPc(value, key.mode).tonic, naming);
  if (form.kind === "strings") {
    const walk = stringWalkFrets(maxFret, form.rules.direction === "down" ? "down" : "up").filter(
      (fret) => fret >= low && fret <= high,
    );
    const start = walk[0] ?? 0;
    return {
      low,
      high,
      prompt: `Saite ${stringName(0, naming)}, Bund ${start}. Benenne den Ton laut und klicke ihn an.`,
      markers: boardMarkers(low, high, key.mode, naming, (_, string, fret) =>
        string === 0 ? { kind: fret === start ? "root" : "scale", target: fret === start } : null,
      ),
    };
  }
  if (form.kind === "random") {
    const wanted = mod(pc + 7, 12);
    return {
      low,
      high,
      prompt: `Spiele und klicke: ${note(wanted)}.`,
      markers: boardMarkers(low, high, key.mode, naming, (at) => ({
        kind: at === pc ? "root" : "scale",
        target: at === wanted,
      })),
    };
  }
  if (form.kind === "intervals") {
    const target = mod(pc + exerciseSemitones(exercise), 12);
    return {
      low,
      high,
      prompt: `Spiele den Grundton ${note(pc)} auf der Gitarre. Klicke die ${exerciseIntervalLabel(exercise)}.`,
      markers: boardMarkers(low, high, key.mode, naming, (at) =>
        at === pc ? { kind: "root" } : at === target ? { kind: "tone", target: true } : null,
      ),
    };
  }
  const scale: ScaleId = SCALE_IDS.includes(form.rules.scale as ScaleId)
    ? (form.rules.scale as ScaleId)
    : key.mode === "major"
      ? "major"
      : "naturalMinor";
  const markers = scaleMarkers(key, scale, { labels: "notes", naming, maxFret, position });
  const first = [...markers].sort((a, b) => a.midi - b.midi || a.string - b.string)[0];
  return {
    low,
    high,
    prompt: "Klicke den nächsten Ton der Lage und spiele ihn.",
    markers: markers.map((marker) => ({ ...marker, target: marker === first })),
  };
}

function ChordBuilderView({
  quality,
  pc,
  position,
  maxFret,
  naming,
}: {
  quality: string;
  pc: number;
  position: number;
  maxFret: number;
  naming: Naming;
}) {
  const chosen: ChordQuality = CHORD_QUALITY_IDS.includes(quality as ChordQuality)
    ? (quality as ChordQuality)
    : "maj";
  const found = useMemo(() => {
    const root = keyFromPc(pc, "major").tonic;
    try {
      return { root, ...voicingFor(root, chosen, { maxFret, position, style: "full" }) };
    } catch {
      return null;
    }
  }, [pc, chosen, position, maxFret]);
  if (!found) return <StateMessage title="Kein spielbarer Griff" />;
  return (
    <div className="flex">
      <ChordDiagram
        voicing={found.voicing}
        root={found.root}
        quality={found.quality}
        name={chordSymbol(found.root, found.quality, naming)}
        naming={naming}
      />
    </div>
  );
}

export function ExercisePreview({ form }: { form: ExerciseForm }) {
  const [chosenPc, setChosenPc] = useState<number | null>(null);
  const [chosenPosition, setChosenPosition] = useState<number | null | undefined>();
  const [sampleMode, setSampleMode] = useState<Mode>("minor");
  const [guitar, setGuitar] = useState<GuitarType | undefined>();
  const [active, setActive] = useState(false);
  const [done, setDone] = useState(false);
  const { guitarType, maxFret, naming } = useGuitar(guitar);

  const onProgression = form.kind === "target_note" || form.kind === "phrasing";
  const whole = !onProgression && form.kind !== "chord_builder";
  const mode: Mode = onProgression
    ? sampleMode
    : form.kind === "chord_builder"
      ? "major"
      : form.rules.mode;
  const storedRoot = optionalInt(form.rules.rootPc, 0, 11);
  const pc = chosenPc ?? storedRoot ?? (mode === "major" ? 0 : onProgression ? 9 : 4);
  const storedPosition = optionalInt(form.rules.position, 0, 24);
  const wanted =
    chosenPosition !== undefined
      ? chosenPosition
      : (storedPosition ?? (whole && form.kind !== "scale" ? null : 0));
  const position = wanted === null ? (whole ? null : 0) : clampPosition(wanted, maxFret);
  const piece = useRealized(
    onProgression ? SAMPLE[sampleMode] : null,
    pc,
    "basis",
    maxFret,
    position ?? 0,
  );
  const level = optionalInt(form.level, 1, 10) ?? 1;
  const exercise = toFretboardExercise(form, level);
  const key = keyFromPc(pc, mode);
  const tone = TONES.includes(form.rules.tone as ChordToneRole)
    ? (form.rules.tone as ChordToneRole)
    : null;
  const maxNotes = optionalInt(form.rules.maxNotes, 1, 12);
  const view =
    onProgression || form.kind === "chord_builder"
      ? null
      : fretboardView(form, exercise, key, pc, position, maxFret, naming);

  return (
    <Panel title="Vorschau" hint="Die Einstellungen hier ändern nur die Vorschau.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          {onProgression && (
            <CompactSelect<Mode>
              className="w-32"
              label="Vorschau: Modus"
              value={sampleMode}
              onChange={setSampleMode}
              options={[
                { value: "minor", label: "Moll" },
                { value: "major", label: "Dur" },
              ]}
            />
          )}
          <KeySelect pc={pc} mode={mode} naming={naming} onChange={setChosenPc} />
          <PositionSelect
            value={position}
            maxFret={maxFret}
            whole={whole}
            onChange={setChosenPosition}
          />
          <GuitarSelect value={guitarType} onChange={setGuitar} />
        </div>
        {onProgression ? (
          <>
            <p className="text-sm text-muted-foreground">
              {form.kind === "target_note"
                ? tone
                  ? `Zielton: ${TONE_LABELS[tone]}.`
                  : "Noch kein Zielton gewählt."
                : maxNotes
                  ? `Höchstens ${maxNotes} ${maxNotes === 1 ? "Ton" : "Töne"}.`
                  : "Keine Begrenzung der Töne."}{" "}
              Gezeigt an einer Beispiel-Akkordfolge.
            </p>
            {piece && (
              <PieceView
                piece={piece}
                naming={naming}
                targetRole={form.kind === "target_note" ? tone : null}
              />
            )}
            <div className="rounded-lg border border-primary/40 bg-accent/40 p-4">
              <div className="flex items-center gap-3">
                <LevelRing level={level} />
                <h3 className="text-lg font-semibold">{exercise.title}</h3>
              </div>
              <p className="mt-2 text-sm">{exercise.instruction}</p>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
                {exercise.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </div>
          </>
        ) : (
          <>
            {view ? (
              <div className="space-y-3">
                <p className="text-sm font-medium">{view.prompt}</p>
                {form.kind === "intervals" && form.rules.hint.trim() && (
                  <p className="text-sm text-muted-foreground">{form.rules.hint}</p>
                )}
                <Fretboard
                  markers={view.markers}
                  lowFret={view.low}
                  highFret={view.high}
                  naming={naming}
                  showLabels={form.kind !== "scale" && !form.rules.hideLabels}
                  label="Griffbrett der Vorschau"
                />
                <FretboardLegend withPlayed={false} />
              </div>
            ) : (
              <ChordBuilderView
                quality={form.rules.chordQuality}
                pc={pc}
                position={position ?? 0}
                maxFret={maxFret}
                naming={naming}
              />
            )}
            <ol>
              <FretboardExerciseCard
                exercise={exercise}
                done={done}
                highlighted={false}
                active={active}
                onStart={() => {
                  setActive(!active);
                  setDone(false);
                }}
                onDone={() => {
                  setDone(true);
                  setActive(false);
                }}
              />
            </ol>
          </>
        )}
      </div>
    </Panel>
  );
}
