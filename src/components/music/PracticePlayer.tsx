import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Minus, Play, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { type Meter, METER_IDS, clampBpm } from "@/music/core/progression";
import { publishPlaybackBeat } from "@/music/audio/clock";
import { type Playback, audioSupported, startPlayback, unlockAudio } from "@/music/audio/engine";
import { backingAudioEvents, guitarAudioEvents } from "@/music/audio/schedule";
import type { GuitarType } from "@/music/guitar/fretboard";
import type { RealizedPiece } from "@/music/guitar/realize";
import { CompactSelect, SETTINGS_LABEL } from "./controls";

export interface PlayerSettings {
  bpm: number;
  meter: Meter;
  barsPerChord: number;
  countInBars: number;
  beat: boolean;
  chords: boolean;
}

interface Props {
  piece: RealizedPiece;
  settings: PlayerSettings;
  guitarType?: GuitarType;
  onSettings: (patch: Partial<PlayerSettings>) => void;
  /** Hide meter and loop length for content with a fixed form (licks). */
  fixedForm?: boolean;
  onBeat?: (beat: number | null) => void;
  /** Total seconds played so far in this exercise. */
  onElapsed?: (seconds: number) => void;
  /** Settings placed before Play in the same bar. */
  leading?: ReactNode;
  /** Accessible name of the whole bar. */
  label?: string;
  /** Homepage: show Beat and Backing switches next to Play. */
  backingToggles?: boolean;
  /** Guest homepage: Start/Stop/Abbrechen/Neustart, 4/4 fixed, Beat and Akkorde hidden. */
  startMode?: boolean;
  onCancel?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  onCount?: (count: number | null) => void;
}

export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Stable identity of the music a loop should play, independent of object reuse. */
function piecePlaybackKey(piece: RealizedPiece): string {
  return [
    piece.meter,
    piece.totalBeats,
    piece.beatsPerBar,
    ...piece.segments.map(
      (segment) =>
        `${segment.start}:${segment.duration}:${segment.resolved.root}:${segment.resolved.quality}`,
    ),
    ...piece.notes.map(
      (note) =>
        `${note.start}:${note.duration}:${note.midi}:${note.string}:${note.articulation ?? ""}:${note.bendSemitones ?? ""}`,
    ),
  ].join("|");
}

/** Metronome and generated backing loop. Audio starts only on a tap. */
export function PracticePlayer({
  piece,
  settings,
  guitarType = "western",
  onSettings,
  fixedForm,
  onBeat,
  onElapsed,
  leading,
  label = "Begleitloop",
  backingToggles = false,
  startMode = false,
  onCancel,
  onPlayingChange,
  onCount,
}: Props) {
  const [playing, setPlaying] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metronome, setMetronome] = useState(false);
  const band = startMode ? false : settings.beat;
  const guitar = startMode ? true : settings.chords;
  const [count, setCount] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const playback = useRef<Playback | null>(null);
  const startedAt = useRef<number | null>(null);
  const banked = useRef(0);
  const onBeatRef = useRef(onBeat);
  onBeatRef.current = onBeat;
  const onElapsedRef = useRef(onElapsed);
  onElapsedRef.current = onElapsed;
  const onPlayingChangeRef = useRef(onPlayingChange);
  onPlayingChangeRef.current = onPlayingChange;
  const onCountRef = useRef(onCount);
  onCountRef.current = onCount;
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const pieceRef = useRef(piece);
  pieceRef.current = piece;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const playbackKey = `${piecePlaybackKey(piece)}|${settings.bpm}|${settings.meter}|${settings.countInBars}|${band}|${guitar}|${metronome}|${guitarType}`;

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
    onCountRef.current?.(null);
    publishPlaybackBeat(null);
    onBeatRef.current?.(null);
  }, []);

  const launch = useCallback(async () => {
    setError(null);
    setStarting(true);
    try {
      playback.current?.stop();
      const currentPiece = pieceRef.current;
      const currentSettings = settingsRef.current;
      const events = [
        ...(startMode || currentSettings.chords ? guitarAudioEvents(currentPiece) : []),
        ...(!startMode && currentSettings.beat ? backingAudioEvents(currentPiece) : []),
      ];
      playback.current = await startPlayback({
        events,
        totalBeats: currentPiece.totalBeats,
        bpm: currentSettings.bpm,
        meter: startMode ? "4/4" : currentSettings.meter,
        countInBars: currentSettings.countInBars,
        metronome: startMode ? false : metronome,
        loop: true,
        guitarType,
        onBeat: (nextBeat) => {
          publishPlaybackBeat(nextBeat);
          if (nextBeat < 0) {
            const nextCount = Math.ceil(-nextBeat);
            setCount((prev) => (prev === nextCount ? prev : nextCount));
            onCountRef.current?.(nextCount);
            onBeatRef.current?.(null);
          } else {
            setCount((prev) => (prev === null ? prev : null));
            onCountRef.current?.(null);
            onBeatRef.current?.(nextBeat);
          }
        },
      });
      if (startedAt.current === null) startedAt.current = Date.now();
      setPlaying(true);
      onPlayingChangeRef.current?.(true);
    } catch (cause) {
      setPlaying(false);
      setError(cause instanceof Error ? cause.message : "Audio konnte nicht gestartet werden.");
    } finally {
      setStarting(false);
    }
  }, [metronome, guitarType, startMode]);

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
  }, [launch, playbackKey]);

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
      onPlayingChangeRef.current?.(false);
    } else {
      unlockAudio();
      void launch();
    }
  };

  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  const startingRef = useRef(starting);
  startingRef.current = starting;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" && event.key !== " ") return;
      if (event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
          return;
        }
      }
      if (document.querySelector("[role='dialog']")) return;
      event.preventDefault();
      if (startingRef.current) return;
      toggleRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const cancel = () => {
    halt();
    setPlaying(false);
    onPlayingChangeRef.current?.(false);
    onCancelRef.current?.();
  };

  const restart = () => {
    halt();
    unlockAudio();
    void launch();
  };

  const [canPlay, setCanPlay] = useState(true);
  useEffect(() => {
    setCanPlay(audioSupported());
  }, []);

  return (
    <div className="min-w-0">
      <div
        role="group"
        aria-label={label}
        className="grid min-w-0 grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap xl:flex-nowrap"
      >
        {leading}
        {canPlay && (
          <div
            role="group"
            aria-label="Begleitloop"
            className="col-span-2 mt-1 flex min-w-0 flex-wrap items-end justify-start gap-x-3 gap-y-2 border-t border-border pt-2.5 sm:mt-0 sm:border-t-0 sm:pt-0 xl:shrink-0 xl:flex-nowrap xl:gap-x-2 xl:border-l xl:pl-2"
          >
            <div className="flex shrink-0 items-end gap-2">
              {startMode ? (
                playing ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      onClick={toggle}
                      disabled={starting}
                      className="h-10 gap-2 px-3"
                      aria-label="Stopp"
                    >
                      <Square />
                      Stopp
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={cancel}
                      disabled={starting}
                      className="h-10 px-3"
                    >
                      Abbrechen
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={restart}
                      disabled={starting}
                      className="h-10 px-3"
                    >
                      Neustart
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    onClick={toggle}
                    disabled={starting}
                    className="h-10 gap-2 px-3"
                    aria-label="Start"
                  >
                    <Play />
                    Start
                  </Button>
                )
              ) : (
                <Button
                  type="button"
                  onClick={toggle}
                  disabled={starting}
                  className="h-10 w-10 shrink-0 rounded-full p-0 [&_svg]:size-4"
                  aria-label={playing ? "Stopp" : "Loop starten"}
                >
                  {playing ? <Square /> : <Play />}
                </Button>
              )}
              <div className="flex flex-col gap-1">
                <span aria-hidden className={`${SETTINGS_LABEL} text-center`}>
                  BPM
                </span>
                <div className="flex items-center">
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="h-10 w-10 xl:w-9"
                    aria-label="Tempo verringern"
                    onClick={() => onSettings({ bpm: clampBpm(settings.bpm - 5) })}
                  >
                    <Minus />
                  </Button>
                  <span className="w-10 text-center">
                    <span
                      data-testid="bpm"
                      className="font-mono text-base font-semibold tabular-nums"
                    >
                      {settings.bpm}
                    </span>
                    <span className="sr-only"> BPM</span>
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="h-10 w-10 xl:w-9"
                    aria-label="Tempo erhöhen"
                    onClick={() => onSettings({ bpm: clampBpm(settings.bpm + 5) })}
                  >
                    <Plus />
                  </Button>
                </div>
              </div>
            </div>
            {!fixedForm && !startMode && (
              <CompactSelect
                toolbar
                className="w-[4.5rem] shrink-0"
                label="Taktart"
                value={settings.meter}
                onChange={(meter) => onSettings({ meter })}
                options={METER_IDS.map((id) => ({ value: id, label: id }))}
              />
            )}
            {startMode && (
              <p className="flex h-10 items-center text-sm font-semibold" data-testid="fixed-meter">
                Taktart 4/4
              </p>
            )}
            {!startMode && (
              <div className="flex shrink-0 flex-col items-center gap-1">
                <Label htmlFor="layer-metronome" className={`${SETTINGS_LABEL} leading-4`}>
                  Metronom
                </Label>
                <div className="flex h-10 items-center">
                  <Switch id="layer-metronome" checked={metronome} onCheckedChange={setMetronome} />
                </div>
              </div>
            )}
            {backingToggles && !startMode && (
              <>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <Label htmlFor="layer-beat" className={`${SETTINGS_LABEL} leading-4`}>
                    Beat
                  </Label>
                  <div className="flex h-10 items-center">
                    <Switch
                      id="layer-beat"
                      aria-label="Beat"
                      checked={settings.beat}
                      onCheckedChange={(beat) => onSettings({ beat })}
                    />
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <Label htmlFor="layer-backing" className={`${SETTINGS_LABEL} leading-4`}>
                    Akkorde
                  </Label>
                  <div className="flex h-10 items-center">
                    <Switch
                      id="layer-backing"
                      aria-label="Akkorde"
                      checked={settings.chords}
                      onCheckedChange={(chords) => onSettings({ chords })}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {!canPlay && (
        <p role="alert" className="mt-2 rounded-lg border border-destructive/50 px-4 py-3 text-sm">
          Dein Browser unterstützt keine Audio-Wiedergabe. Tabs und Griffbrett funktionieren
          trotzdem.
        </p>
      )}
      <p aria-live="polite" className="mt-2 text-xs text-muted-foreground empty:mt-0">
        {starting && "Audio wird gestartet …"}
        {!starting && count !== null && `Einzähler: ${count}`}
        {!starting && count === null && playing && `Loop läuft · ${formatDuration(elapsed)}`}
        {!starting && !playing && elapsed > 0 && `${formatDuration(elapsed)} geübt`}
      </p>
      {error && (
        <p role="alert" className="mt-2 rounded-lg border border-destructive/50 px-4 py-3 text-sm">
          {error} Prüfe, ob der Ton am Gerät an ist, und tippe noch einmal auf Play.
        </p>
      )}
    </div>
  );
}
