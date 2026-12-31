import { useLayoutEffect, useRef, useState } from "react";
import type { Naming } from "@/music/core/theory";
import { chordSymbol } from "@/music/core/theory";
import { STRING_COUNT, stringName } from "@/music/guitar/fretboard";
import type { RealizedPiece } from "@/music/guitar/realize";
import { buildTab } from "@/music/guitar/tab";
import {
  TAB_LOOKAHEAD_BARS,
  TAB_PLAYHEAD_X,
  tabBeatX,
  tabScrollOffset,
  tabViewportMinWidth,
} from "@/lib/tab-scroll";

interface Props {
  piece: RealizedPiece;
  naming: Naming;
  /** Current beat while playing, for the play cursor. */
  beat?: number | null;
  /** Static preview without playhead measurement, for saved builder lists. */
  compact?: boolean;
}

const COL = 30;
const ROW = 18;
const GUTTER = 22;
const TOP = 26;
const BAR_PAD = 8;

/** Continuous tablature: fixed playhead, two bars of lookahead, no jump while playing. */
export function TabView({ piece, naming, beat, compact = false }: Props) {
  const bars = buildTab(piece);
  const height = TOP + (STRING_COUNT - 1) * ROW + 34;
  const y = (string: number) => TOP + (STRING_COUNT - 1 - string) * ROW;
  const columns = bars[0]?.columns ?? 1;
  const barWidth = columns * COL + BAR_PAD;
  const pxPerBeat = barWidth / piece.beatsPerBar;
  const totalWidth = Math.max(barWidth, bars.length * barWidth);
  const playing = !compact && beat !== null && beat !== undefined && beat >= 0;
  const offset = tabScrollOffset(playing ? beat : 0, pxPerBeat);
  const playheadX = playing ? Math.min(TAB_PLAYHEAD_X, tabBeatX(beat ?? 0, pxPerBeat)) : null;
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState(tabViewportMinWidth(barWidth));

  useLayoutEffect(() => {
    if (compact) return;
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
  }, [compact]);

  const minWidth = tabViewportMinWidth(barWidth);
  const shownWidth = Math.max(viewport, minWidth);

  return (
    <div
      className="flex min-w-0 max-w-full font-mono"
      data-testid="tab"
      data-playing={playing ? "true" : "false"}
      data-scroll-offset={Math.round(offset * 100) / 100}
      data-lookahead={TAB_LOOKAHEAD_BARS}
    >
      <svg
        aria-hidden
        width={GUTTER}
        height={height}
        viewBox={`0 0 ${GUTTER} ${height}`}
        className="block shrink-0"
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
      <div
        ref={viewportRef}
        className={
          playing
            ? "relative min-w-0 flex-1 overflow-hidden"
            : "relative min-w-0 flex-1 overflow-x-auto overscroll-x-contain"
        }
        style={{ minWidth: Math.min(shownWidth, minWidth) }}
        data-testid="tab-viewport"
      >
        <div
          className="relative"
          style={{
            width: totalWidth,
            transform: playing ? `translateX(${-offset}px)` : undefined,
          }}
          data-testid="tab-strip"
        >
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
        </div>
        {playheadX !== null && (
          <div
            data-testid="tab-playhead"
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-primary"
            style={{ left: playheadX, height }}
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
      Unter jedem Anschlag steht der Notenwert (1/4 = Viertel, 1/8 = Achtel, Punkt = punktiert), Pausen in Klammern.
      Zeichen: h Hammer-on · p Pull-off · / Slide · b Bending · ~ Vibrato.
    </p>
  );
}
