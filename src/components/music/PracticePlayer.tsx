import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Minus, Play, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Meter, METER_IDS, clampBpm } from "@/music/core/progression";
import { publishPlaybackBeat } from "@/music/audio/clock";
import { type Playback, audioSupported, startPlayback, unlockAudio } from "@/music/audio/engine";
import { backingAudioEvents, guitarAudioEvents } from "@/music/audio/schedule";
import type { GuitarType } from "@/music/guitar/fretboard";
import type { RealizedPiece } from "@/music/guitar/realize";
import { cn } from "@/lib/utils";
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
  /** Compact sticky bar that stays reachable while scrolling. */
  mini?: boolean;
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
  mini = false,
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

  const toggleClass = (pressed: boolean) =>
    cn(
      mini
        ? "min-h-7 whitespace-nowrap rounded-full px-2 text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        : "min-h-8 whitespace-nowrap rounded-full px-2.5 text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
      pressed ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div
      className={cn(
        "min-w-0",
        mini &&
          (startMode
            ? "fixed inset-x-0 bottom-2 z-20 border-t border-border bg-background/95 px-4 py-1.5 backdrop-blur-md sm:left-1/2 sm:right-auto sm:w-[min(72rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:rounded-lg sm:border sm:px-2"
            : "fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 border-t border-border bg-background/95 px-4 py-1.5 backdrop-blur-md md:bottom-2 md:left-1/2 md:right-auto md:w-[min(72rem,calc(100%-2rem))] md:-translate-x-1/2 md:rounded-lg md:border md:px-2"),
      )}
      data-testid={mini ? "mini-player" : undefined}
    >
      <div
        role="group"
        aria-label={label}
        className={cn(
          "flex min-w-0 flex-wrap items-end gap-x-2 gap-y-1.5",
          mini && "md:justify-center",
        )}
      >
        {leading}
        {canPlay && (
          <div
            role="group"
            aria-label="Begleitloop"
            className={cn(
              "flex min-w-0 flex-wrap items-end gap-x-2 gap-y-1.5",
              mini ? "justify-center" : "justify-start",
            )}
          >
            <div className="flex shrink-0 items-end gap-1.5">
              {startMode ? (
                playing ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      onClick={toggle}
                      disabled={starting}
                      className="h-8 gap-1.5 px-2.5"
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
                      className="h-8 px-2.5"
                    >
                      Abbrechen
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={restart}
                      disabled={starting}
                      className="h-8 px-2.5"
                    >
                      Neustart
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    onClick={toggle}
                    disabled={starting}
                    className="h-8 gap-1.5 px-2.5"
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
                  className="h-8 w-8 shrink-0 rounded-full p-0 [&_svg]:size-3.5"
                  aria-label={playing ? "Stopp" : "Loop starten"}
                >
                  {playing ? <Square /> : <Play />}
                </Button>
              )}
              <div className="flex flex-col gap-0.5">
                <span aria-hidden className={`${SETTINGS_LABEL} text-center`}>
                  BPM
                </span>
                <div className="flex items-center">
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Tempo verringern"
                    onClick={() => onSettings({ bpm: clampBpm(settings.bpm - 5) })}
                  >
                    <Minus />
                  </Button>
                  <span className="w-9 text-center">
                    <span
                      data-testid="bpm"
                      className="font-mono text-sm font-semibold tabular-nums"
                    >
                      {settings.bpm}
                    </span>
                    <span className="sr-only"> BPM</span>
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8"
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
                className="shrink-0"
                label="Taktart"
                value={settings.meter}
                onChange={(meter) => onSettings({ meter })}
                options={METER_IDS.map((id) => ({ value: id, label: id }))}
              />
            )}
            {startMode && (
              <p className="flex h-8 items-center text-sm font-semibold" data-testid="fixed-meter">
                Taktart 4/4
              </p>
            )}
            {!startMode && (
              <div
                role="group"
                aria-label="Begleitung"
                className="inline-flex shrink-0 gap-0.5 rounded-full border border-border bg-secondary p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={metronome}
                  aria-label="Metronom"
                  onClick={() => setMetronome((value) => !value)}
                  className={toggleClass(metronome)}
                >
                  Metronom
                </button>
                {backingToggles && (
                  <>
                    <button
                      type="button"
                      aria-pressed={settings.beat}
                      aria-label="Beat"
                      onClick={() => onSettings({ beat: !settings.beat })}
                      className={toggleClass(settings.beat)}
                    >
                      Beat
                    </button>
                    <button
                      type="button"
                      aria-pressed={settings.chords}
                      aria-label="Akkorde"
                      onClick={() => onSettings({ chords: !settings.chords })}
                      className={toggleClass(settings.chords)}
                    >
                      Akkorde
                    </button>
                  </>
                )}
              </div>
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
      <p aria-live="polite" className="mt-1 text-xs text-muted-foreground empty:mt-0">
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
