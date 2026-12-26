import { useCallback, useEffect, useRef, useState } from "react";
import { Minus, Play, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { type Meter, MAX_BPM, METER_IDS, MIN_BPM, clampBpm } from "@/music/core/progression";
import { type Playback, audioSupported, startPlayback } from "@/music/audio/engine";
import { backingAudioEvents, guitarAudioEvents } from "@/music/audio/schedule";
import type { RealizedPiece } from "@/music/guitar/realize";
import { Segmented } from "./controls";

export interface PlayerSettings {
  bpm: number;
  meter: Meter;
  barsPerChord: number;
  countInBars: number;
}

interface Props {
  piece: RealizedPiece;
  settings: PlayerSettings;
  onSettings: (patch: Partial<PlayerSettings>) => void;
  /** Hide meter and loop length for content with a fixed form (licks). */
  fixedForm?: boolean;
  onBeat?: (beat: number | null) => void;
  /** Total seconds played so far in this exercise. */
  onElapsed?: (seconds: number) => void;
}

export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Metronome and generated backing loop. Audio starts only on a tap. */
export function PracticePlayer({ piece, settings, onSettings, fixedForm, onBeat, onElapsed }: Props) {
  const [playing, setPlaying] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [band, setBand] = useState(true);
  const [guitar, setGuitar] = useState(true);
  const [metronome, setMetronome] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const playback = useRef<Playback | null>(null);
  const startedAt = useRef<number | null>(null);
  const banked = useRef(0);
  const onBeatRef = useRef(onBeat);
  onBeatRef.current = onBeat;
  const onElapsedRef = useRef(onElapsed);
  onElapsedRef.current = onElapsed;

  const halt = useCallback(() => {
    playback.current?.stop();
    playback.current = null;
    if (startedAt.current !== null) {
      banked.current += (Date.now() - startedAt.current) / 1000;
      startedAt.current = null;
    }
    setElapsed(banked.current);
    onElapsedRef.current?.(banked.current);
    setCount(null);
    onBeatRef.current?.(null);
  }, []);

  const launch = useCallback(async () => {
    setError(null);
    setStarting(true);
    try {
      playback.current?.stop();
      const events = [...(guitar ? guitarAudioEvents(piece) : []), ...(band ? backingAudioEvents(piece) : [])];
      playback.current = await startPlayback({
        events,
        totalBeats: piece.totalBeats,
        bpm: settings.bpm,
        meter: settings.meter,
        countInBars: settings.countInBars,
        metronome,
        loop: true,
        onBeat: (beat) => {
          if (beat < 0) {
            setCount(Math.ceil(-beat));
            onBeatRef.current?.(null);
          } else {
            setCount(null);
            onBeatRef.current?.(beat);
          }
        },
      });
      if (startedAt.current === null) startedAt.current = Date.now();
      setPlaying(true);
    } catch (cause) {
      setPlaying(false);
      setError(cause instanceof Error ? cause.message : "Audio konnte nicht gestartet werden.");
    } finally {
      setStarting(false);
    }
  }, [piece, settings.bpm, settings.meter, settings.countInBars, band, guitar, metronome]);

  // Restart with the new music or settings while playing; never auto-start.
  const playingRef = useRef(false);
  playingRef.current = playing;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (playingRef.current) void launch();
  }, [launch]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const running = startedAt.current === null ? 0 : (Date.now() - startedAt.current) / 1000;
      setElapsed(banked.current + running);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playing]);

  useEffect(() => () => halt(), [halt]);

  const toggle = () => {
    if (playing) {
      halt();
      setPlaying(false);
    } else {
      void launch();
    }
  };

  if (!audioSupported()) {
    return (
      <p role="alert" className="rounded-lg border border-destructive/50 px-4 py-3 text-sm">
        Dein Browser unterstützt keine Audio-Wiedergabe. Tabs und Griffbrett funktionieren trotzdem.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
        <Button
          type="button"
          size="lg"
          onClick={toggle}
          disabled={starting}
          className="h-16 w-16 shrink-0 rounded-full p-0 [&_svg]:size-6"
          aria-label={playing ? "Stopp" : "Loop starten"}
        >
          {playing ? <Square /> : <Play />}
        </Button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="icon-lg" className="h-11 w-11" aria-label="Tempo verringern" onClick={() => onSettings({ bpm: clampBpm(settings.bpm - 5) })}>
              <Minus />
            </Button>
            <div className="min-w-24 text-center">
              <span data-testid="bpm" className="font-display text-3xl font-semibold tabular-nums">{settings.bpm}</span>
              <span className="ml-1 text-xs text-muted-foreground">BPM</span>
            </div>
            <Button type="button" variant="secondary" size="icon-lg" className="h-11 w-11" aria-label="Tempo erhöhen" onClick={() => onSettings({ bpm: clampBpm(settings.bpm + 5) })}>
              <Plus />
            </Button>
          </div>
          <Slider
            className="mt-3"
            aria-label="Tempo"
            min={MIN_BPM}
            max={MAX_BPM}
            step={1}
            value={[settings.bpm]}
            onValueChange={(value) => onSettings({ bpm: clampBpm(value[0] ?? settings.bpm) })}
          />
          <p className="mt-1 text-xs text-muted-foreground">{MIN_BPM}–{MAX_BPM} BPM</p>
        </div>
      </div>

      <p aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
        {starting && "Audio wird gestartet …"}
        {!starting && count !== null && `Einzähler: ${count}`}
        {!starting && count === null && playing && `Loop läuft · ${formatDuration(elapsed)} geübt`}
        {!starting && !playing && elapsed > 0 && `${formatDuration(elapsed)} geübt`}
        {!starting && !playing && elapsed === 0 && "Tippe auf Play – der Ton startet erst dann."}
      </p>
      {error && (
        <p role="alert" className="rounded-lg border border-destructive/50 px-4 py-3 text-sm">
          {error} Prüfe, ob der Ton am Gerät an ist, und tippe noch einmal auf Play.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {!fixedForm && (
          <div>
            <p className="mb-1.5 text-xs text-muted-foreground">Taktart</p>
            <Segmented label="Taktart" value={settings.meter} onChange={(meter) => onSettings({ meter })} options={METER_IDS.map((id) => ({ value: id, label: id }))} />
          </div>
        )}
        {!fixedForm && (
          <div>
            <p className="mb-1.5 text-xs text-muted-foreground">Loop-Länge</p>
            <Segmented
              label="Loop-Länge"
              value={settings.barsPerChord}
              onChange={(barsPerChord) => onSettings({ barsPerChord })}
              options={[
                { value: 1, label: "1 Takt pro Akkord" },
                { value: 2, label: "2 Takte pro Akkord" },
              ]}
            />
          </div>
        )}
        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">Einzähler</p>
          <Segmented
            label="Einzähler"
            value={settings.countInBars}
            onChange={(countInBars) => onSettings({ countInBars })}
            options={[
              { value: 0, label: "Aus" },
              { value: 1, label: "1 Takt" },
              { value: 2, label: "2 Takte" },
            ]}
          />
        </div>
        <div className="space-y-2.5">
          <p className="text-xs text-muted-foreground">Was du hörst</p>
          {(
            [
              ["band", "Begleitband (Bass & Drums)", band, setBand],
              ["guitar", "Gitarre aus der Tabulatur", guitar, setGuitar],
              ["metronome", "Metronom", metronome, setMetronome],
            ] as const
          ).map(([id, text, checked, set]) => (
            <div key={id} className="flex min-h-9 items-center gap-3">
              <Switch id={`layer-${id}`} checked={checked} onCheckedChange={set} />
              <Label htmlFor={`layer-${id}`}>{text}</Label>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
