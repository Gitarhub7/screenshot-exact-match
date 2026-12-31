import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  TAB_PLAYHEAD_X,
  interpolateTabBeat,
  tabBeatX,
  tabFitScale,
  tabLayoutMode,
  tabScrollOffset,
} from "@/lib/tab-scroll";
import type { Naming } from "@/music/core/theory";
import { chordSymbol } from "@/music/core/theory";
import { STRING_COUNT, stringName } from "@/music/guitar/fretboard";
import type { RealizedPiece } from "@/music/guitar/realize";
import { buildTab, type TabBar } from "@/music/guitar/tab";

interface Props {
  piece: RealizedPiece;
  naming: Naming;
  /** Current beat while playing, for the play cursor. */
  beat?: number | null;
  /** Tempo used to interpolate between beat samples. */
  bpm?: number;
  /** Static preview that still fits every bar, for saved builder lists. */
  compact?: boolean;
}

const COL = 30;
const ROW = 18;
const GUTTER = 22;
const TOP = 26;
const BAR_PAD = 8;

const TabStrip = memo(function TabStrip({
  bars,
  piece,
  naming,
  barWidth,
  totalWidth,
  height,
}: {
  bars: TabBar[];
  piece: RealizedPiece;
  naming: Naming;
  barWidth: number;
  totalWidth: number;
  height: number;
}) {
  const y = (string: number) => TOP + (STRING_COUNT - 1 - string) * ROW;
  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${height}`}
      width={totalWidth}
      height={height}
      role="img"
      aria-label={`Tabulatur mit ${bars.length} Takten`}
    >
      {bars.map((bar) => {
        const origin = bar.index * barWidth;
        const x = (column: number) => origin + (column + 0.5) * COL;
        return (
          <g key={bar.index} data-testid="tab-bar" data-bar={bar.index}>
            {Array.from({ length: STRING_COUNT }, (_, string) => (
              <line
                key={string}
                x1={origin}
                x2={origin + barWidth}
                y1={y(string)}
                y2={y(string)}
                className="stroke-border"
                strokeWidth={1}
              />
            ))}
            <line
              x1={origin + barWidth - 1}
              x2={origin + barWidth - 1}
              y1={y(5)}
              y2={y(0)}
              className="stroke-muted-foreground"
              strokeWidth={1}
            />
            {bar.chords.map((chord) => {
              const segment = piece.segments[chord.segment];
              if (!segment) return null;
              return (
                <text
                  key={`${chord.column}-${chord.segment}`}
                  x={x(chord.column) - 6}
                  y={12}
                  className="fill-primary font-sans text-[12px] font-semibold"
                >
                  {chordSymbol(segment.resolved.root, segment.resolved.quality, naming)}
                </text>
              );
            })}
            {bar.cells.map((cell) => {
              const text = `${cell.fret}${cell.sign}`;
              return (
                <g
                  key={`${cell.column}-${cell.string}`}
                  data-testid="tab-note"
                  data-string={cell.string}
                  data-fret={cell.fret}
                  data-midi={cell.midi}
                >
                  <rect
                    x={x(cell.column) - text.length * 4 - 1}
                    y={y(cell.string) - 7}
                    width={text.length * 8 + 2}
                    height={14}
                    rx={3}
                    className={cell.isTarget ? "fill-primary" : "fill-card"}
                  />
                  <text
                    x={x(cell.column)}
                    y={y(cell.string) + 4}
                    textAnchor="middle"
                    className={`text-[12px] font-semibold ${cell.isTarget ? "fill-primary-foreground" : "fill-foreground"}`}
                  >
                    {text}
                  </text>
                </g>
              );
            })}
            {bar.rhythm.map((entry) => (
              <text
                key={`${entry.column}-${entry.rest}`}
                x={x(entry.column)}
                y={height - 8}
                textAnchor="middle"
                className="fill-muted-foreground text-[9px]"
              >
                {entry.rest ? `(${entry.label})` : entry.label}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
});

function playheadAt(
  layout: "fit" | "continuous",
  beat: number,
  pxPerBeat: number,
  scale: number,
): number {
  if (layout === "fit") return tabBeatX(beat, pxPerBeat) * scale;
  return Math.min(TAB_PLAYHEAD_X, tabBeatX(beat, pxPerBeat));
}

/** Fit every bar on wide screens; phones keep a continuous strip and a fixed playhead. */
export function TabView({ piece, naming, beat, bpm = 90, compact = false }: Props) {
  const mobile = useIsMobile();
  const reducedMotion = useReducedMotion();
  const bars = useMemo(() => buildTab(piece), [piece]);
  const height = TOP + (STRING_COUNT - 1) * ROW + 34;
  const y = (string: number) => TOP + (STRING_COUNT - 1 - string) * ROW;
  const columns = bars[0]?.columns ?? 1;
  const barWidth = columns * COL + BAR_PAD;
  const pxPerBeat = barWidth / piece.beatsPerBar;
  const totalWidth = Math.max(barWidth, bars.length * barWidth);
  const layout = tabLayoutMode(mobile, compact);
  const playing = !compact && beat !== null && beat !== undefined && beat >= 0;
  const viewportRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const sampleRef = useRef({ beat: beat ?? 0, at: 0 });
  const visualBeatRef = useRef<number | null>(playing ? (beat ?? 0) : null);
  const visualRef = useRef({ layout, pxPerBeat, scale: 1 });
  const [viewport, setViewport] = useState(0);

  useLayoutEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.floor(node.clientWidth);
      if (next > 0) setViewport(next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [layout]);

  const scale = layout === "fit" ? tabFitScale(totalWidth, viewport || totalWidth) : 1;
  visualRef.current = { layout, pxPerBeat, scale };
  const shownBeat = playing ? (visualBeatRef.current ?? beat ?? 0) : 0;
  const offset = layout === "continuous" ? tabScrollOffset(playing ? shownBeat : 0, pxPerBeat) : 0;
  const playheadX = playing ? playheadAt(layout, shownBeat, pxPerBeat, scale) : null;
  const frameHeight = layout === "fit" ? height * scale : height;

  const applyVisual = (nextBeat: number) => {
    visualBeatRef.current = nextBeat;
    const strip = stripRef.current;
    const head = playheadRef.current;
    const current = visualRef.current;
    if (current.layout === "continuous") {
      const nextOffset = tabScrollOffset(nextBeat, current.pxPerBeat);
      if (strip) strip.style.transform = `translateX(${-nextOffset}px)`;
      if (head) head.style.left = `${playheadAt(current.layout, nextBeat, current.pxPerBeat, 1)}px`;
      return;
    }
    if (strip) strip.style.transform = `scale(${current.scale})`;
    if (head) {
      head.style.left = `${playheadAt(current.layout, nextBeat, current.pxPerBeat, current.scale)}px`;
    }
  };
  const applyVisualRef = useRef(applyVisual);
  applyVisualRef.current = applyVisual;

  useLayoutEffect(() => {
    sampleRef.current = { beat: beat ?? 0, at: performance.now() };
    visualBeatRef.current = playing ? (beat ?? 0) : null;
    if (playing) applyVisualRef.current(beat ?? 0);
  }, [beat, playing, layout, pxPerBeat, scale]);

  useLayoutEffect(() => {
    if (!playing || reducedMotion) return;
    let frame = 0;
    const tick = (now: number) => {
      const sample = sampleRef.current;
      const next = interpolateTabBeat(
        sample.beat,
        now - sample.at,
        bpm,
        piece.meter,
        piece.totalBeats,
      );
      applyVisualRef.current(next);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, reducedMotion, bpm, piece.meter, piece.totalBeats, layout, pxPerBeat, scale]);

  return (
    <div
      className="flex min-w-0 max-w-full overflow-hidden font-mono"
      data-testid="tab"
      data-playing={playing ? "true" : "false"}
      data-layout={layout}
      data-scroll-offset={Math.round(offset * 100) / 100}
      data-scale={Math.round(scale * 1000) / 1000}
    >
      <div
        className="shrink-0 overflow-hidden"
        style={{
          width: layout === "fit" ? GUTTER * scale : GUTTER,
          height: frameHeight,
        }}
      >
        <svg
          aria-hidden
          width={GUTTER}
          height={height}
          viewBox={`0 0 ${GUTTER} ${height}`}
          className="block origin-top-left"
          style={layout === "fit" ? { transform: `scale(${scale})` } : undefined}
        >
          {Array.from({ length: STRING_COUNT }, (_, string) => (
            <text
              key={string}
              x={4}
              y={y(string) + 4}
              className="fill-muted-foreground text-[10px]"
            >
              {stringName(string, naming)}
            </text>
          ))}
        </svg>
      </div>
      <div
        ref={viewportRef}
        className="relative min-w-0 flex-1 overflow-hidden"
        style={{ height: frameHeight }}
        data-testid="tab-viewport"
      >
        <div
          ref={stripRef}
          className="relative origin-top-left will-change-transform"
          style={{
            width: totalWidth,
            height,
            transform:
              layout === "fit"
                ? `scale(${scale})`
                : playing
                  ? `translateX(${-offset}px)`
                  : undefined,
          }}
          data-testid="tab-strip"
        >
          <TabStrip
            bars={bars}
            piece={piece}
            naming={naming}
            barWidth={barWidth}
            totalWidth={totalWidth}
            height={height}
          />
        </div>
        {playheadX !== null && (
          <div
            ref={playheadRef}
            data-testid="tab-playhead"
            className="pointer-events-none absolute top-0 w-0.5 bg-primary"
            style={{ left: playheadX, height: frameHeight }}
            aria-hidden
          />
        )}
      </div>
    </div>
  );
}

export function TabLegend() {
  return (
    <p className="text-xs text-muted-foreground">
      Unter jedem Anschlag steht der Notenwert (1/4 = Viertel, 1/8 = Achtel, Punkt = punktiert),
      Pausen in Klammern. Zeichen: h Hammer-on · p Pull-off · / Slide · b Bending · ~ Vibrato.
    </p>
  );
}
