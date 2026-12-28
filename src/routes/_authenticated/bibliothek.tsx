import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChordDiagram } from "@/components/music/ChordDiagram";
import {
  Chip,
  KeyPicker,
  PageHeader,
  Panel,
  Segmented,
  StateMessage,
} from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import {
  CHORD_QUALITIES,
  CHORD_QUALITY_IDS,
  type ChordQuality,
  SCALE_IDS,
  SCALES,
  type ScaleId,
  chordNotes,
  chordSymbol,
  formatNote,
  keyFromPc,
  notePc,
} from "@/music/core/theory";
import { availablePositions } from "@/music/guitar/fretboard";
import { voicingFor, voicingsAcrossNeck } from "@/music/guitar/voicings";
import { scaleMarkers, type LabelMode } from "@/music/guitar/tab";

export const Route = createFileRoute("/_authenticated/bibliothek")({
  head: () => ({ meta: [{ title: `Bibliothek – ${APP_NAME}` }] }),
  component: LibraryPage,
});

function LibraryPage() {
  const { naming, maxFret } = useGuitar();
  const [tab, setTab] = useState<"chords" | "scales">("chords");
  const [mode, setMode] = useState<"major" | "minor">("major");
  const [keyPc, setKeyPc] = useState(0);
  const [quality, setQuality] = useState<ChordQuality>("maj");
  const [scale, setScale] = useState<ScaleId>("major");
  const [labels, setLabels] = useState<LabelMode>("intervals");
  const [position, setPosition] = useState<number | null>(null);

  const key = keyFromPc(keyPc, mode);
  const positions = availablePositions(maxFret);
  const voicings = useMemo(
    () => voicingsAcrossNeck(key.tonic, quality, maxFret, positions),
    [key.tonic, quality, maxFret, positions],
  );
  const fallback = useMemo(() => {
    try {
      return voicingFor(key.tonic, quality, { maxFret, position: 0, style: "full" });
    } catch {
      return null;
    }
  }, [key.tonic, quality, maxFret]);
  const markers = useMemo(
    () => scaleMarkers(key, scale, { labels, naming, maxFret, position }),
    [key, scale, labels, naming, maxFret, position],
  );

  return (
    <>
      <PageHeader
        title="Bibliothek"
        lead="Akkorde und Skalen in jeder Tonart, immer innerhalb deines höchsten Bundes."
      />
      <Segmented
        label="Bibliothek"
        value={tab}
        onChange={setTab}
        options={[
          { value: "chords", label: "Akkorde" },
          { value: "scales", label: "Skalen" },
        ]}
      />

      {tab === "chords" ? (
        <div className="mt-5 space-y-5">
          <Panel>
            <div className="space-y-4">
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">Grundton</p>
                <KeyPicker
                  value={key}
                  mode="major"
                  naming={naming}
                  onChange={(next) => setKeyPc(notePc(next.tonic))}
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">Akkordtyp</p>
                <div className="flex flex-wrap gap-1.5">
                  {CHORD_QUALITY_IDS.map((id) => (
                    <Chip key={id} active={quality === id} onClick={() => setQuality(id)}>
                      {CHORD_QUALITIES[id].label}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </Panel>
          <Panel
            title={chordSymbol(key.tonic, quality, naming)}
            hint={`Töne: ${chordNotes(key.tonic, quality)
              .map((note) => formatNote(note, naming))
              .join(" · ")}`}
          >
            {voicings.length > 0 ? (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {voicings.map((voicing) => (
                  <ChordDiagram
                    key={voicing.frets.join("-")}
                    voicing={voicing}
                    root={key.tonic}
                    quality={quality}
                    name={chordSymbol(key.tonic, quality, naming)}
                    caption={voicing.hasOpen ? "offen" : `${voicing.lowFret}. Bund`}
                  />
                ))}
              </div>
            ) : fallback ? (
              <div className="space-y-3">
                <p className="text-sm text-warning">
                  {chordSymbol(key.tonic, quality, naming)} ist bis Bund {maxFret} nicht vollständig
                  greifbar. Angezeigt wird {chordSymbol(key.tonic, fallback.quality, naming)}.
                </p>
                <ChordDiagram
                  voicing={fallback.voicing}
                  root={key.tonic}
                  quality={fallback.quality}
                  name={chordSymbol(key.tonic, fallback.quality, naming)}
                />
              </div>
            ) : (
              <StateMessage
                title="Kein spielbarer Griff"
                text="Erhöhe den höchsten Bund im Profil oder wähle einen anderen Akkord."
              />
            )}
          </Panel>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <Panel>
            <div className="space-y-4">
              <Segmented
                label="Tongeschlecht"
                value={mode}
                onChange={(next) => {
                  setMode(next);
                  setScale(next === "major" ? "major" : "naturalMinor");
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
            </div>
          </Panel>
          <Panel title={`${formatNote(key.tonic, naming)} ${SCALES[scale].label}`}>
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
            <Fretboard
              markers={markers}
              lowFret={position === null ? 0 : position}
              highFret={position === null ? maxFret : Math.min(maxFret, position + 4)}
              naming={naming}
              label="Griffbrett mit Skalentönen"
            />
            <div className="mt-3">
              <FretboardLegend withTarget={false} withPlayed={false} />
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
