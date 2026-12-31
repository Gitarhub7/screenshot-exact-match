import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  clampTabOffset,
  tabBeatX,
  tabFitScale,
  tabLayoutMode,
  tabLoopPlayheadX,
  tabLoopScrollOffset,
  tabMaxOffset,
  tabStripTransform,
  unwrapLoopBeat,
} from "@/lib/tab-scroll";
import { readPlaybackBeat } from "@/music/audio/clock";
import type { Naming } from "@/music/core/theory";
import { ARTICULATION_LABELS, ARTICULATIONS } from "@/music/core/progression";
import { chordSymbol } from "@/music/core/theory";
import { STRING_COUNT, stringName } from "@/music/guitar/fretboard";
import type { RealizedPiece } from "@/music/guitar/realize";
import { buildTab, type TabBar } from "@/music/guitar/tab";

interface Props {
  piece: RealizedPiece;
  naming: Naming;
  /** Current beat while playing, for the play cursor. */
  beat?: number | null;
  /** Static preview that still fits every bar, for saved builder lists. */
  compact?: boolean;
}

const COL = 30;
const ROW = 18;
const GUTTER = 22;
const TOP = 26;
const BAR_PAD = 8;
const DRAG_THRESHOLD = 6;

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
  return tabLoopPlayheadX(beat, pxPerBeat);
}

function liveBeat(fallback: number | null | undefined): number | null {
  const clock = readPlaybackBeat();
  if (clock !== null && clock >= 0) return clock;
  if (fallback === null || fallback === undefined) return null;
  return fallback;
}

interface Drag {
  id: number;
  x: number;
  y: number;
  start: number;
  moved: boolean;
}

/** Readable tab strip: pan later bars by hand or mouse, Play returns to the start playhead. */
export const TabView = memo(function TabView({ piece, naming, beat, compact = false }: Props) {
  const reducedMotion = useReducedMotion();
  const bars = useMemo(() => buildTab(piece), [piece]);
  const height = TOP + (STRING_COUNT - 1) * ROW + 34;
  const y = (string: number) => TOP + (STRING_COUNT - 1 - string) * ROW;
  const columns = bars[0]?.columns ?? 1;
  const barWidth = columns * COL + BAR_PAD;
  const pxPerBeat = barWidth / piece.beatsPerBar;
  const totalWidth = Math.max(barWidth, bars.length * barWidth);
  const sampled = liveBeat(beat);
  const playing = !compact && sampled !== null && sampled >= 0;
  const viewportRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const beatRef = useRef(beat);
  beatRef.current = beat;
  const unwrappedRef = useRef(playing ? (sampled ?? 0) : 0);
  const panRef = useRef(0);
  const drag = useRef<Drag | null>(null);
  const visualRef = useRef({
    layout: "continuous" as "fit" | "continuous",
    pxPerBeat,
    scale: 1,
    loopWidth: totalWidth,
    totalBeats: piece.totalBeats,
    viewport: 0,
    playing,
    compact,
  });
  const [viewport, setViewport] = useState(0);
  const layout = tabLayoutMode(compact, totalWidth, viewport);
  const pannable = !compact && !playing && tabMaxOffset(totalWidth, viewport) > 0;
  const doubled = layout === "continuous" && playing;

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
  visualRef.current = {
    layout,
    pxPerBeat,
    scale,
    loopWidth: totalWidth,
    totalBeats: piece.totalBeats,
    viewport,
    playing,
    compact,
  };
  const shownBeat = playing ? unwrappedRef.current : 0;
  const followOffset =
    layout === "continuous" && playing
      ? tabLoopScrollOffset(shownBeat, pxPerBeat, totalWidth)
      : 0;
  const idleOffset = pannable ? clampTabOffset(panRef.current, totalWidth, viewport) : 0;
  const offset = playing ? followOffset : idleOffset;
  const playheadX = playing
    ? playheadAt(layout, layout === "continuous" ? shownBeat : (sampled ?? 0), pxPerBeat, scale)
    : null;
  const frameHeight = layout === "fit" ? height * scale : height;

  const writeOffset = (nextOffset: number) => {
    const tab = stripRef.current?.closest("[data-testid='tab']");
    if (tab instanceof HTMLElement) {
      tab.setAttribute("data-scroll-offset", String(Math.round(nextOffset * 100) / 100));
    }
  };

  const applyPan = (nextPan: number) => {
    const current = visualRef.current;
    const clamped = clampTabOffset(nextPan, current.loopWidth, current.viewport);
    panRef.current = clamped;
    const strip = stripRef.current;
    if (strip && current.layout === "continuous" && !current.playing) {
      strip.style.transform = tabStripTransform("continuous", clamped, 1);
    }
    writeOffset(clamped);
  };

  const applyVisual = (nextBeat: number) => {
    const current = visualRef.current;
    const unwrapped =
      current.layout === "continuous"
        ? unwrapLoopBeat(unwrappedRef.current, nextBeat, current.totalBeats)
        : nextBeat;
    unwrappedRef.current = unwrapped;
    const strip = stripRef.current;
    const head = playheadRef.current;
    const nextOffset =
      current.layout === "continuous"
        ? tabLoopScrollOffset(unwrapped, current.pxPerBeat, current.loopWidth)
        : 0;
    if (strip) {
      strip.style.transform = tabStripTransform(current.layout, nextOffset, current.scale);
    }
    if (head) {
      head.style.left = `${playheadAt(
        current.layout,
        current.layout === "continuous" ? unwrapped : nextBeat,
        current.pxPerBeat,
        current.scale,
      )}px`;
    }
    writeOffset(nextOffset);
  };
  const applyVisualRef = useRef(applyVisual);
  applyVisualRef.current = applyVisual;
  const applyPanRef = useRef(applyPan);
  applyPanRef.current = applyPan;

  useLayoutEffect(() => {
    if (playing) {
      panRef.current = 0;
      drag.current = null;
      const next = liveBeat(beatRef.current);
      if (next !== null && next >= 0) applyVisualRef.current(next);
      return;
    }
    unwrappedRef.current = 0;
    panRef.current = clampTabOffset(panRef.current, totalWidth, viewport);
    applyPanRef.current(panRef.current);
  }, [beat, playing, layout, pxPerBeat, scale, totalWidth, viewport]);

  useLayoutEffect(() => {
    if (!playing || reducedMotion) return;
    let frame = 0;
    const tick = () => {
      const next = liveBeat(beatRef.current);
      if (next !== null && next >= 0) applyVisualRef.current(next);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, reducedMotion, piece.totalBeats, layout, pxPerBeat, scale]);

  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div
      className="flex min-w-0 max-w-full overflow-hidden font-mono"
      data-testid="tab"
      data-playing={playing ? "true" : "false"}
      data-layout={layout}
      data-pannable={pannable ? "true" : "false"}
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
        className={`relative min-w-0 flex-1 overflow-hidden${pannable ? " cursor-grab active:cursor-grabbing" : ""}`}
        style={{ height: frameHeight, touchAction: pannable ? "pan-y" : "auto" }}
        data-testid="tab-viewport"
        tabIndex={pannable ? 0 : undefined}
        role={pannable ? "group" : undefined}
        aria-label={pannable ? "Tabulatur. Mit Hand oder Maus nach links und rechts schieben." : undefined}
        onKeyDown={
          pannable
            ? (event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                applyPan(panRef.current + (event.key === "ArrowRight" ? barWidth : -barWidth));
              }
            : undefined
        }
        onPointerDown={
          pannable
            ? (event) => {
                if (event.pointerType === "mouse" && event.button !== 0) return;
                if (event.pointerType === "touch" && event.isPrimary === false) return;
                drag.current = {
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                  start: panRef.current,
                  moved: false,
                };
              }
            : undefined
        }
        onPointerMove={
          pannable
            ? (event) => {
                const current = drag.current;
                if (!current || current.id !== event.pointerId) return;
                if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
                  endDrag();
                  return;
                }
                const dx = event.clientX - current.x;
                const dy = event.clientY - current.y;
                if (!current.moved) {
                  if (Math.abs(dx) <= DRAG_THRESHOLD) return;
                  if (event.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) return;
                  current.moved = true;
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                }
                applyPan(current.start - dx);
              }
            : undefined
        }
        onPointerUp={pannable ? () => endDrag() : undefined}
        onPointerCancel={pannable ? () => endDrag() : undefined}
        onPointerLeave={
          pannable
            ? (event) => {
                if (event.pointerType === "mouse" && drag.current && !drag.current.moved) {
                  endDrag();
                }
              }
            : undefined
        }
      >
        <div
          ref={stripRef}
          className="relative origin-top-left will-change-transform"
          style={{
            width: doubled ? totalWidth * 2 : totalWidth,
            height,
            transform: tabStripTransform(layout, offset, scale),
          }}
          data-testid="tab-strip"
        >
          <div data-loop-copy="0">
            <TabStrip
              bars={bars}
              piece={piece}
              naming={naming}
              barWidth={barWidth}
              totalWidth={totalWidth}
              height={height}
            />
          </div>
          {doubled && (
            <div
              className="absolute top-0"
              style={{ left: totalWidth }}
              data-loop-copy="1"
              aria-hidden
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
          )}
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
});

export function occurringTechniques(piece: RealizedPiece | null | undefined) {
  if (!piece) return [];
  const seen = new Set(piece.notes.map((note) => note.articulation).filter(Boolean));
  return ARTICULATIONS.filter((id) => seen.has(id));
}

export function TabLegend({ piece }: { piece?: RealizedPiece | null }) {
  const techniques = occurringTechniques(piece);
  return (
    <p className="text-xs text-muted-foreground">
      Unter jedem Anschlag steht der Notenwert (1/4 = Viertel, 1/8 = Achtel, Punkt = punktiert),
      Pausen in Klammern.
      {techniques.length > 0
        ? ` Zeichen: ${techniques
            .map((id) => `${ARTICULATION_LABELS[id].sign} ${ARTICULATION_LABELS[id].label}`)
            .join(" · ")}.`
        : ""}
    </p>
  );
}
