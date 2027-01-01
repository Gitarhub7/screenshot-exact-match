import { useMemo, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CompactSelect } from "@/components/music/controls";
import { downloadText } from "@/music/core/builder-export";
import { startPlayback, unlockAudio, type Playback } from "@/music/audio/engine";
import type { SavedComposition } from "@/lib/saved-compositions";
import type { SavedProgression } from "@/lib/saved-progressions";
import {
  SONG_DYNAMICS,
  SONG_SECTION_NAMES,
  cloneSection,
  compactSongContent,
  emptySongSection,
  moveItem,
  sectionBars,
  snapshotTrackFromLibrary,
  songAudioEvents,
  songExportPdf,
  songExportSvg,
  songExportText,
  songHasPlayableTrack,
  songKey,
  trackBars,
  transposeSong,
  validSongTrack,
  clampRepeats,
  type SongContent,
  type SongDraft,
  type SongSection,
  type SongTrack,
  type SongTrackKind,
} from "@/lib/song";
import type { GuitarType } from "@/music/guitar/fretboard";
import {
  allKeys,
  formatKey,
  keyFromPc,
  notePc,
  type Mode,
  type Naming,
} from "@/music/core/theory";
import type { Meter } from "@/music/core/progression";

const TRACK_LABELS: Record<SongTrackKind, string> = {
  folge: "Akkordfolge",
  riff: "Riff",
  lick: "Lick",
  solo: "Solo",
  akkord: "Akkord",
};

export function SongBuilder({
  draft,
  naming,
  maxFret,
  guitarType,
  library,
  sequences,
  onChange,
  onCreateKind,
}: {
  draft: SongDraft;
  naming: Naming;
  maxFret: number;
  guitarType: GuitarType;
  library: SavedComposition[];
  sequences: SavedProgression[];
  onChange: (draft: SongDraft) => void;
  onCreateKind: (kind: SongTrackKind) => void;
}) {
  const song = draft.content;
  const key = songKey(song);
  const [pickerSectionId, setPickerSectionId] = useState<string | null>(null);
  const [playError, setPlayError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const playback = useRef<Playback | null>(null);

  const patchSong = (next: SongContent) => onChange({ ...draft, content: next });
  const patchSection = (sectionId: string, patch: Partial<SongSection>) => {
    patchSong({
      ...song,
      sections: song.sections.map((section) =>
        section.id === sectionId ? { ...section, ...patch } : section,
      ),
    });
  };

  const grouped = useMemo(
    () => ({
      folge: sequences,
      riff: library.filter((item) => item.kind === "riff" && item.lick),
      lick: library.filter((item) => item.kind === "lick" && item.lick),
      solo: library.filter((item) => item.kind === "solo" && item.lick),
      akkord: library.filter((item) => item.kind === "akkord" && item.chord),
    }),
    [library, sequences],
  );

  const addTrack = (sectionId: string, track: SongTrack) => {
    patchSong({
      ...song,
      sections: song.sections.map((section) =>
        section.id === sectionId ? { ...section, tracks: [...section.tracks, track] } : section,
      ),
    });
    setPickerSectionId(null);
  };

  const stop = () => {
    playback.current?.stop();
    playback.current = null;
    setPlaying(false);
  };

  const play = async () => {
    setPlayError(null);
    const playable = compactSongContent(song);
    if (!songHasPlayableTrack(playable)) {
      setPlayError("Wähle mindestens eine Spur, bevor du den Song abspielst.");
      return;
    }
    try {
      unlockAudio();
      stop();
      const { events, totalBeats } = songAudioEvents(playable, { maxFret, position: 5 });
      playback.current = await startPlayback({
        events,
        totalBeats,
        bpm: song.bpm,
        meter: song.meter,
        countInBars: 0,
        metronome: false,
        loop: false,
        guitarType,
        onEnd: () => setPlaying(false),
      });
      setPlaying(true);
    } catch (cause) {
      setPlayError(cause instanceof Error ? cause.message : "Abspielen fehlgeschlagen.");
    }
  };

  const exportSetup = { maxFret, position: 5 };
  const exportSong = compactSongContent(song);

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <CompactSelect
          toolbar
          label="Grundton"
          value={song.tonicPc}
          onChange={(tonicPc) =>
            patchSong(transposeSong(song, keyFromPc(tonicPc, song.mode)))
          }
          options={allKeys(song.mode).map((entry) => ({
            value: notePc(entry.tonic),
            label: formatKey(entry, naming),
          }))}
        />
        <CompactSelect
          toolbar
          label="Modus"
          value={song.mode}
          onChange={(mode: Mode) => patchSong(transposeSong(song, keyFromPc(song.tonicPc, mode)))}
          options={[
            { value: "major", label: "Dur" },
            { value: "minor", label: "Moll" },
          ]}
        />
        <label className="text-sm">
          BPM
          <Input
            aria-label="BPM"
            className="mt-1 h-11"
            inputMode="numeric"
            value={song.bpm}
            onChange={(event) => {
              const bpm = Number(event.target.value);
              if (!Number.isFinite(bpm)) return;
              patchSong({ ...song, bpm: Math.min(240, Math.max(40, Math.round(bpm))) });
            }}
          />
        </label>
        <CompactSelect
          toolbar
          label="Taktart"
          value={song.meter}
          onChange={(meter: Meter) => patchSong({ ...song, meter })}
          options={[
            { value: "4/4", label: "4/4" },
            { value: "6/8", label: "6/8" },
          ]}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {formatKey(key, naming)} · {song.bpm} BPM · {song.meter}
      </p>

      <div className="space-y-3">
        {song.sections.map((section, sectionIndex) => (
          <section
            key={section.id}
            className="space-y-3 rounded-xl border border-border bg-secondary/30 p-3"
          >
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-40 flex-1 text-sm">
                Abschnitt
                <Input
                  aria-label={`Abschnittsname ${sectionIndex + 1}`}
                  className="mt-1 h-11"
                  list="song-section-names"
                  value={section.name}
                  onChange={(event) => patchSection(section.id, { name: event.target.value })}
                />
              </label>
              <label className="w-24 text-sm">
                Wiederholung
                <Input
                  aria-label={`Abschnittswiederholung ${sectionIndex + 1}`}
                  className="mt-1 h-11"
                  inputMode="numeric"
                  value={section.repeats}
                  onChange={(event) =>
                    patchSection(section.id, { repeats: clampRepeats(Number(event.target.value)) })
                  }
                />
              </label>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11"
                  aria-label={`Abschnitt ${sectionIndex + 1} nach oben`}
                  disabled={sectionIndex === 0}
                  onClick={() =>
                    patchSong({ ...song, sections: moveItem(song.sections, sectionIndex, -1) })
                  }
                >
                  Hoch
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11"
                  aria-label={`Abschnitt ${sectionIndex + 1} nach unten`}
                  disabled={sectionIndex === song.sections.length - 1}
                  onClick={() =>
                    patchSong({ ...song, sections: moveItem(song.sections, sectionIndex, 1) })
                  }
                >
                  Runter
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11"
                  aria-label={`Abschnitt ${sectionIndex + 1} kopieren`}
                  onClick={() => {
                    const copy = cloneSection(section);
                    const sections = [...song.sections];
                    sections.splice(sectionIndex + 1, 0, copy);
                    patchSong({ ...song, sections });
                  }}
                >
                  Kopieren
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 text-destructive hover:text-destructive"
                  aria-label={`Abschnitt ${sectionIndex + 1} löschen`}
                  disabled={song.sections.length <= 1}
                  onClick={() =>
                    patchSong({
                      ...song,
                      sections: song.sections.filter((entry) => entry.id !== section.id),
                    })
                  }
                >
                  <X className="size-5" aria-hidden="true" />
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {sectionBars(section, song.meter)} Takte in diesem Abschnitt
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="text-sm">
                Strumming
                <Input
                  aria-label={`Strumming ${sectionIndex + 1}`}
                  className="mt-1 h-11"
                  placeholder="↓ ↑ ×"
                  value={section.strumming}
                  onChange={(event) => patchSection(section.id, { strumming: event.target.value })}
                />
              </label>
              <label className="text-sm">
                Dynamik
                <Input
                  aria-label={`Dynamik ${sectionIndex + 1}`}
                  className="mt-1 h-11"
                  list="song-dynamics"
                  placeholder="leise, laut, Arpeggio"
                  value={section.dynamics}
                  onChange={(event) => patchSection(section.id, { dynamics: event.target.value })}
                />
              </label>
              <label className="text-sm">
                Notiz
                <Input
                  aria-label={`Notiz ${sectionIndex + 1}`}
                  className="mt-1 h-11"
                  placeholder="Textzeile oder Hinweis"
                  value={section.note}
                  onChange={(event) => patchSection(section.id, { note: event.target.value })}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1">
              {["↓", "↑", "×"].map((symbol) => (
                <Button
                  key={symbol}
                  type="button"
                  variant="secondary"
                  className="h-10 min-w-10"
                  aria-label={`Strumming ${symbol} ${sectionIndex + 1}`}
                  onClick={() =>
                    patchSection(section.id, {
                      strumming: `${section.strumming}${section.strumming ? " " : ""}${symbol}`,
                    })
                  }
                >
                  {symbol}
                </Button>
              ))}
              {SONG_DYNAMICS.map((label) => (
                <Button
                  key={label}
                  type="button"
                  variant="secondary"
                  className="h-10"
                  aria-label={`Dynamik ${label} ${sectionIndex + 1}`}
                  onClick={() => patchSection(section.id, { dynamics: label })}
                >
                  {label}
                </Button>
              ))}
            </div>

            <ul className="space-y-2">
              {section.tracks.filter(validSongTrack).map((track, trackIndex) => (
                <li
                  key={track.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                >
                  <div>
                    <p className="font-medium">
                      {TRACK_LABELS[track.kind]} · {track.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {trackBars(track, song.meter)} Takte · {clampRepeats(track.repeats)}×
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <label className="text-xs">
                      Spur {trackIndex + 1} Wiederholung
                      <Input
                        aria-label={`Spur ${trackIndex + 1} Wiederholung in Abschnitt ${sectionIndex + 1}`}
                        className="mt-1 h-10 w-16"
                        inputMode="numeric"
                        value={track.repeats}
                        onChange={(event) =>
                          patchSection(section.id, {
                            tracks: section.tracks.map((entry) =>
                              entry.id === track.id
                                ? { ...entry, repeats: clampRepeats(Number(event.target.value)) }
                                : entry,
                            ),
                          })
                        }
                      />
                    </label>
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10"
                      aria-label={`Spur ${trackIndex + 1} nach oben in Abschnitt ${sectionIndex + 1}`}
                      disabled={trackIndex === 0}
                      onClick={() =>
                        patchSection(section.id, {
                          tracks: moveItem(section.tracks, trackIndex, -1),
                        })
                      }
                    >
                      Hoch
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10"
                      aria-label={`Spur ${trackIndex + 1} nach unten in Abschnitt ${sectionIndex + 1}`}
                      disabled={trackIndex === section.tracks.filter(validSongTrack).length - 1}
                      onClick={() =>
                        patchSection(section.id, {
                          tracks: moveItem(section.tracks, trackIndex, 1),
                        })
                      }
                    >
                      Runter
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 text-destructive hover:text-destructive"
                      aria-label={`Spur ${trackIndex + 1} löschen in Abschnitt ${sectionIndex + 1}`}
                      onClick={() =>
                        patchSection(section.id, {
                          tracks: section.tracks.filter((entry) => entry.id !== track.id),
                        })
                      }
                    >
                      <X className="size-5" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            {section.tracks.filter(validSongTrack).length === 0 || pickerSectionId === section.id ? (
              <TrackPicker
                grouped={grouped}
                onPick={(track) => addTrack(section.id, track)}
                onCreateKind={onCreateKind}
                onCancel={() => setPickerSectionId(null)}
                canCancel={section.tracks.filter(validSongTrack).length > 0}
              />
            ) : (
              <Button
                type="button"
                variant="secondary"
                className="h-11 text-success"
                aria-label={`Spur hinzufügen in Abschnitt ${sectionIndex + 1}`}
                onClick={() => setPickerSectionId(section.id)}
              >
                <Plus className="size-5" aria-hidden="true" />
                Spur hinzufügen
              </Button>
            )}
          </section>
        ))}
      </div>

      <datalist id="song-section-names">
        {SONG_SECTION_NAMES.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <datalist id="song-dynamics">
        {SONG_DYNAMICS.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <Button
        type="button"
        variant="secondary"
        className="h-11"
        onClick={() =>
          patchSong({
            ...song,
            sections: [...song.sections, emptySongSection("Verse")],
          })
        }
      >
        <Plus className="size-5" aria-hidden="true" />
        Abschnitt hinzufügen
      </Button>

      <div className="flex flex-wrap gap-2">
        <Button type="button" className="h-11" onClick={() => void (playing ? stop() : play())}>
          {playing ? "Stopp" : "Play"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-11"
          onClick={() =>
            downloadText(`${draft.title || "song"}.txt`, songExportText(draft.title, exportSong, naming, exportSetup), "text/plain")
          }
        >
          Text exportieren
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-11"
          onClick={() =>
            downloadText(`${draft.title || "song"}.pdf`, songExportPdf(draft.title, exportSong, naming, exportSetup), "application/pdf")
          }
        >
          PDF exportieren
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-11"
          onClick={() =>
            downloadText(`${draft.title || "song"}.svg`, songExportSvg(draft.title, exportSong, naming, exportSetup), "image/svg+xml")
          }
        >
          Bild exportieren
        </Button>
      </div>
      {playError && (
        <p className="text-sm text-destructive" role="alert">
          {playError}
        </p>
      )}
    </div>
  );
}

function TrackPicker({
  grouped,
  onPick,
  onCreateKind,
  onCancel,
  canCancel,
}: {
  grouped: {
    folge: SavedProgression[];
    riff: SavedComposition[];
    lick: SavedComposition[];
    solo: SavedComposition[];
    akkord: SavedComposition[];
  };
  onPick: (track: SongTrack) => void;
  onCreateKind: (kind: SongTrackKind) => void;
  onCancel: () => void;
  canCancel: boolean;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-dashed border-border p-3">
      <p className="text-sm font-medium">Spur aus der Bibliothek wählen</p>
      {(
        [
          ["folge", "Akkordfolgen", grouped.folge],
          ["riff", "Riffs", grouped.riff],
          ["lick", "Licks", grouped.lick],
          ["solo", "Solos", grouped.solo],
          ["akkord", "Akkorde", grouped.akkord],
        ] as const
      ).map(([kind, label, items]) => (
        <div key={kind} className="space-y-1">
          <p className="text-xs text-muted-foreground">{label}</p>
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground">Noch nichts gespeichert.</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {items.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  variant="secondary"
                  className="h-10"
                  onClick={() => {
                    if (kind === "folge") {
                      const sequence = item as SavedProgression;
                      onPick(
                        snapshotTrackFromLibrary({
                          kind: "folge",
                          title: sequence.title,
                          sourceId: sequence.id,
                          sequence: sequence.content,
                          sequenceKeyId: sequence.keyId,
                        }),
                      );
                      return;
                    }
                    const saved = item as SavedComposition;
                    onPick(
                      snapshotTrackFromLibrary({
                        kind,
                        title: saved.title,
                        sourceId: saved.id,
                        ...(saved.lick ? { lick: saved.lick } : {}),
                        ...(saved.chord ? { chord: saved.chord } : {}),
                        repeats: saved.repeats ?? 1,
                      }),
                    );
                  }}
                >
                  {item.title}
                </Button>
              ))}
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            className="h-10"
            onClick={() => onCreateKind(kind)}
          >
            {kind === "folge"
              ? "Neue Akkordfolge bauen"
              : kind === "riff"
                ? "Neues Riff bauen"
                : kind === "lick"
                  ? "Neues Lick bauen"
                  : kind === "solo"
                    ? "Neues Solo bauen"
                    : "Neuen Akkord bauen"}
          </Button>
        </div>
      ))}
      {canCancel && (
        <Button type="button" variant="ghost" className="h-10" onClick={onCancel}>
          Auswahl schließen
        </Button>
      )}
    </div>
  );
}
