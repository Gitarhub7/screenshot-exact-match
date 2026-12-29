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
import { CompactSelect } from "./controls";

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
export function PracticePlayer({
  piece,
  settings,
  onSettings,
  fixedForm,
  onBeat,
  onElapsed,
}: Props) {
  const [playing, setPlaying] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [band, setBand] = useState(false);
  const [guitar, setGuitar] = useState(true);
  const [metronome, setMetronome] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [beat, setBeat] = useState<number | null>(null);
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
    setBeat(null);
    onBeatRef.current?.(null);
  }, []);

  const launch = useCallback(async () => {
    setError(null);
    setStarting(true);
    try {
      playback.current?.stop();
      const events = [
        ...(guitar ? guitarAudioEvents(piece) : []),
        ...(band ? backingAudioEvents(piece) : []),
      ];
      playback.current = await startPlayback({
        events,
        totalBeats: piece.totalBeats,
        bpm: settings.bpm,
        meter: settings.meter,
        countInBars: settings.countInBars,
        metronome,
        loop: true,
        onBeat: (nextBeat) => {
          if (nextBeat < 0) {
            setCount(Math.ceil(-nextBeat));
            setBeat(null);
            onBeatRef.current?.(null);
          } else {
            setCount(null);
            setBeat(nextBeat);
            onBeatRef.current?.(nextBeat);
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

  const [canPlay, setCanPlay] = useState(true);
  useEffect(() => {
    setCanPlay(audioSupported());
  }, []);

  const barProgress =
    beat === null ? 0 : ((beat % piece.beatsPerBar) + piece.beatsPerBar) / piece.beatsPerBar;

  if (!canPlay) {
    return (
      <p role="alert" className="rounded-lg border border-destructive/50 px-4 py-3 text-sm">
        Dein Browser unterstützt keine Audio-Wiedergabe. Tabs und Griffbrett funktionieren trotzdem.
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex min-w-0 flex-wrap items-end gap-x-3 gap-y-3">
        <Button
          type="button"
          size="lg"
          onClick={toggle}
          disabled={starting}
          className="h-12 w-12 shrink-0 rounded-full p-0 [&_svg]:size-5"
          aria-label={playing ? "Stopp" : "Loop starten"}
        >
          {playing ? <Square /> : <Play />}
        </Button>
        <div className="flex min-w-0 flex-1 basis-[12rem] flex-col gap-1">
          <p className="text-[11px] text-muted-foreground">Tempo</p>
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="h-9 w-9"
              aria-label="Tempo verringern"
              onClick={() => onSettings({ bpm: clampBpm(settings.bpm - 5) })}
            >
              <Minus />
            </Button>
            <div className="min-w-[4.75rem] shrink-0 text-center">
              <span data-testid="bpm" className="font-mono text-xl font-semibold tabular-nums">
                {settings.bpm}
              </span>
              <span className="ml-1 text-xs text-muted-foreground">BPM</span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="h-9 w-9"
              aria-label="Tempo erhöhen"
              onClick={() => onSettings({ bpm: clampBpm(settings.bpm + 5) })}
            >
              <Plus />
            </Button>
            <Slider
              className="min-w-0 basis-full sm:basis-24 sm:flex-1"
              aria-label="Tempo"
              min={MIN_BPM}
              max={MAX_BPM}
              step={1}
              value={[settings.bpm]}
              onValueChange={(value) => onSettings({ bpm: clampBpm(value[0] ?? settings.bpm) })}
            />
          </div>
        </div>
        {!fixedForm && (
          <CompactSelect
            className="w-[5.5rem] max-w-full"
            label="Taktart"
            value={settings.meter}
            onChange={(meter) => onSettings({ meter })}
            options={METER_IDS.map((id) => ({ value: id, label: id }))}
          />
        )}
        {!fixedForm && (
          <CompactSelect
            className="w-[7.25rem] max-w-full"
            label="Takte"
            value={settings.barsPerChord}
            onChange={(barsPerChord) => onSettings({ barsPerChord })}
            options={[
              { value: 1, label: "1 / Akkord" },
              { value: 2, label: "2 / Akkord" },
            ]}
          />
        )}
        <CompactSelect
          className="w-[6.5rem] max-w-full"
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
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <div className="flex min-h-9 items-center gap-2">
          <Switch id="layer-metronome" checked={metronome} onCheckedChange={setMetronome} />
          <Label htmlFor="layer-metronome">Metronom</Label>
        </div>
        <div className="flex min-h-9 items-center gap-2">
          <Switch id="layer-band" checked={band} onCheckedChange={setBand} />
          <Label htmlFor="layer-band">Beat</Label>
        </div>
        <div className="flex min-h-9 items-center gap-2">
          <Switch id="layer-guitar" checked={guitar} onCheckedChange={setGuitar} />
          <Label htmlFor="layer-guitar">Akkorde</Label>
        </div>
        <div className="flex min-w-0 flex-1 basis-28 items-center gap-2 sm:max-w-48">
          <span className="text-[11px] text-muted-foreground">Takt</span>
          <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div
              className="h-full bg-primary transition-[width] duration-150"
              style={{ width: `${Math.min(100, Math.max(0, barProgress * 100))}%` }}
            />
          </div>
        </div>
      </div>

      <p aria-live="polite" className="text-sm text-muted-foreground">
        {starting && "Audio wird gestartet …"}
        {!starting && count !== null && `Einzähler: ${count}`}
        {!starting && count === null && playing && `Loop läuft · ${formatDuration(elapsed)}`}
        {!starting && !playing && elapsed > 0 && `${formatDuration(elapsed)} geübt`}
        {!starting && !playing && elapsed === 0 && "Loop bereit"}
      </p>
      {error && (
        <p role="alert" className="rounded-lg border border-destructive/50 px-4 py-3 text-sm">
          {error} Prüfe, ob der Ton am Gerät an ist, und tippe noch einmal auf Play.
        </p>
      )}
    </div>
  );
}
