import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Chip,
  ConstraintBar,
  KeyPicker,
  PageHeader,
  Panel,
  Segmented,
} from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import {
  INTERVAL_NAMES,
  SCALE_IDS,
  SCALES,
  type ScaleId,
  formatKey,
  formatNote,
  interval,
  keyFromPc,
  notePc,
  parseNote,
} from "@/music/core/theory";
import { availablePositions, pitchAt } from "@/music/guitar/fretboard";
import { intervalTargets, scaleMarkers, type FretMarker, type LabelMode } from "@/music/guitar/tab";

export const Route = createFileRoute("/_authenticated/griffbrett")({
  head: () => ({ meta: [{ title: `Griffbrett – ${APP_NAME}` }] }),
  component: FretboardPage,
});

function FretboardPage() {
  const { naming, guitarType, maxFret } = useGuitar();
  const [mode, setMode] = useState<"major" | "minor">("major");
  const [keyPc, setKeyPc] = useState(0);
  const [scale, setScale] = useState<ScaleId>("minorPentatonic");
  const [labels, setLabels] = useState<LabelMode>("notes");
  const [position, setPosition] = useState<number | null>(null);
  const [selected, setSelected] = useState<{ string: number; fret: number } | null>(null);
  const [intervalName, setIntervalName] = useState<(typeof INTERVAL_NAMES)[number]>("b7");

  const key = keyFromPc(keyPc, mode);
  const positions = availablePositions(maxFret);
  const baseMarkers = useMemo(
    () => scaleMarkers(key, scale, { labels, naming, maxFret, position }),
    [key, scale, labels, naming, maxFret, position],
  );
  const targets = selected
    ? intervalTargets(selected, interval(intervalName).semitones, maxFret)
    : [];
  const markers: FretMarker[] = baseMarkers.map((marker) => ({
    ...marker,
    target: targets.some(
      (target) => target.string === marker.string && target.fret === marker.fret,
    ),
  }));
  const extraTargets = targets.filter(
    (target) =>
      !markers.some((marker) => marker.string === target.string && marker.fret === target.fret),
  );
  const lowFret = position === null ? 0 : position;
  const highFret = position === null ? maxFret : Math.min(maxFret, position + 4);

  return (
    <>
      <PageHeader
        title="Griffbrett"
        lead="Sieh die Töne in deiner Lage, tippe einen Ton an und finde das Intervall daneben."
      />
      <ConstraintBar
        keyLabel={formatKey(key, naming)}
        guitarType={guitarType}
        position={position}
        maxFret={maxFret}
      />

      <Panel className="mt-5">
        <div className="space-y-4">
          <Segmented
            label="Tongeschlecht"
            value={mode}
            onChange={(next) => {
              setMode(next);
              setKeyPc(notePc(keyFromPc(keyPc, next).tonic));
            }}
            options={[
              { value: "major", label: "Dur" },
              { value: "minor", label: "Moll" },
            ]}
          />
          <KeyPicker
            value={key}
            mode={mode}
            naming={naming}
            onChange={(next) => setKeyPc(notePc(next.tonic))}
          />
          <div className="flex flex-wrap gap-1.5">
            {SCALE_IDS.map((id) => (
              <Chip key={id} active={scale === id} onClick={() => setScale(id)}>
                {SCALES[id].label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-col gap-3 lg:flex-row">
            <Segmented
              label="Beschriftung"
              value={labels}
              onChange={setLabels}
              options={[
                { value: "intervals", label: "Intervalle" },
                { value: "notes", label: "Notennamen" },
              ]}
            />
            <Segmented
              label="Lage"
              value={position ?? -1}
              onChange={(value) => setPosition(value === -1 ? null : value)}
              options={[
                { value: -1, label: "Ganzes Brett" },
                ...positions.map((value) => ({
                  value,
                  label: value === 0 ? "Offen" : `${value}. Bund`,
                })),
              ]}
            />
          </div>
        </div>
      </Panel>

      <Panel className="mt-5" title={`${formatNote(key.tonic, naming)} ${SCALES[scale].label}`}>
        <Fretboard
          markers={[
            ...markers,
            ...extraTargets.map((target) => ({
              string: target.string,
              fret: target.fret,
              midi: target.midi,
              label: intervalName,
              kind: "scale" as const,
              played: false,
              target: true,
            })),
          ]}
          lowFret={lowFret}
          highFret={highFret}
          naming={naming}
          selected={selected}
          onSelect={(marker) => setSelected({ string: marker.string, fret: marker.fret })}
          label="Griffbrett zum Erkunden"
        />
        <div className="mt-3">
          <FretboardLegend />
        </div>
        <div className="mt-4 space-y-2">
          <p className="text-sm text-muted-foreground">
            {selected
              ? `Ausgewählt: ${formatMidi(pitchAt(selected.string, selected.fret), naming)}. Gesucht wird ${intervalName}.`
              : "Tippe einen Ton an, um Intervalle in Reichweite zu sehen."}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {INTERVAL_NAMES.map((name) => (
              <Chip key={name} active={intervalName === name} onClick={() => setIntervalName(name)}>
                {name}
              </Chip>
            ))}
          </div>
        </div>
      </Panel>
    </>
  );
}

function formatMidi(midi: number, naming: "german" | "international"): string {
  const names = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const parsed = parseNote(names[((midi % 12) + 12) % 12] ?? "C");
  return parsed ? formatNote(parsed, naming) : "";
}
