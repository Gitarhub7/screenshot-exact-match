import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { FretMarker } from "@/music/guitar/tab";
import { STRING_COUNT, pitchAt } from "@/music/guitar/fretboard";
import type { Naming } from "@/music/core/theory";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  clampNeckView,
  lageFromView,
  panNeckView,
  viewFromWindow,
  zoomNeckView,
  type NeckView,
} from "@/lib/neck-view";

const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const MARKER_STYLE = {
  root: { fill: "fill-primary", text: "fill-primary-foreground" },
  tone: { fill: "fill-tone", text: "fill-tone-foreground" },
  scale: { fill: "fill-scale-note", text: "fill-foreground" },
} as const;

interface Props {
  markers: FretMarker[];
  lowFret: number;
  highFret: number;
  naming: Naming;
  /** Highest playable fret. Needed when the board can pan across the neck. */
  maxFret?: number;
  /** Highlighted place, e.g. the anchor for interval navigation. */
  selected?: { string: number; fret: number } | null;
  onSelect?: (marker: { string: number; fret: number; midi: number }) => void;
  label: string;
  showLabels?: boolean;
  /** Positions whose names stay visible while the other labels are hidden. */
  revealed?: { string: number; fret: number }[];
  /** Allow clicks on every fret, including places without a visible marker. */
  pickAny?: boolean;
  /** Pan and zoom the neck. Notes stay attached to their frets. */
  interactive?: boolean;
  /** Changes when the Lage dropdown jumps the view. */
  resetKey?: string | number;
  allowWholeLage?: boolean;
  onLageChange?: (lage: number | null) => void;
}

/** Dark wooden fretboard, low E at the bottom. Everything shown comes from the marker list. */
export function Fretboard({
  markers,
  lowFret,
  highFret,
  selected,
  onSelect,
  label,
  showLabels = true,
  revealed = [],
  pickAny = false,
  maxFret,
  interactive = false,
  resetKey,
  allowWholeLage = false,
  onLageChange,
}: Props) {
  const reduced = useReducedMotion();
  const neckMax = maxFret ?? highFret;
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null);
  const pinch = useRef<{ distance: number; span: number } | null>(null);
  const suppressClick = useRef(false);
  const [view, setView] = useState<NeckView>(() => viewFromWindow(lowFret, highFret, neckMax));
  const viewRef = useRef(view);
  viewRef.current = view;

  const windowRef = useRef({ lowFret, highFret, neckMax });
  windowRef.current = { lowFret, highFret, neckMax };
  useEffect(() => {
    const current = windowRef.current;
    const base = viewFromWindow(current.lowFret, current.highFret, current.neckMax);
    const wider =
      base.span >= current.neckMax - 0.2
        ? base
        : clampNeckView(
            { start: Math.max(0, base.start - 1), span: base.span + 2 },
            current.neckMax,
          );
    setView(wider);
  }, [resetKey, neckMax]);

  const publishLage = (next: NeckView) => {
    onLageChange?.(lageFromView(next, neckMax, allowWholeLage));
  };

  const updateView = (next: NeckView, settle = false) => {
    viewRef.current = next;
    setView(next);
    if (settle) publishLage(next);
  };

  const lageTimer = useRef<number | null>(null);
  const lageChangeRef = useRef(onLageChange);
  lageChangeRef.current = onLageChange;
  const scheduleLage = (next: NeckView) => {
    if (lageTimer.current !== null) window.clearTimeout(lageTimer.current);
    lageTimer.current = window.setTimeout(() => {
      lageTimer.current = null;
      lageChangeRef.current?.(lageFromView(next, neckMax, allowWholeLage));
    }, 180);
  };
  const scheduleLageRef = useRef(scheduleLage);
  scheduleLageRef.current = scheduleLage;

  useEffect(() => {
    if (!interactive) return;
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      const pinchZoom = event.ctrlKey || event.metaKey;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY) + 1;
      if (!pinchZoom && !horizontal) return;
      event.preventDefault();
      let next = viewRef.current;
      if (horizontal) {
        if (Math.abs(event.deltaX) < 4) return;
        next = panNeckView(next, neckMax, event.deltaX / 140);
      } else {
        const rect = stage.getBoundingClientRect();
        const anchor = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5;
        const step = Math.max(-0.018, Math.min(0.018, event.deltaY * 0.00045));
        if (Math.abs(step) < 0.002) return;
        next = zoomNeckView(next, neckMax, 1 + step, anchor);
      }
      viewRef.current = next;
      setView(next);
      scheduleLageRef.current(next);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      stage.removeEventListener("wheel", onWheel);
      if (lageTimer.current !== null) window.clearTimeout(lageTimer.current);
    };
  }, [interactive, neckMax, allowWholeLage, onLageChange]);

  const drawLow = interactive ? 0 : lowFret;
  const drawHigh = interactive ? neckMax : highFret;
  const showNut = drawLow === 0;
  const first = showNut ? 1 : drawLow;
  const fretCount = Math.max(1, drawHigh - first + 1);
  const cell = 54;
  const left = 34;
  const top = 16;
  const gap = 26;
  const width = left + fretCount * cell + 16;
  const height = top + (STRING_COUNT - 1) * gap + 28;
  const stringY = (string: number) => top + (STRING_COUNT - 1 - string) * gap;
  const fretX = (fret: number) =>
    fret === 0 && showNut ? left - 14 : left + (fret - first + 0.5) * cell;
  const boardTop = top - 8;
  const boardHeight = (STRING_COUNT - 1) * gap + 16;
  const viewX = interactive
    ? Math.max(0, view.start <= 0 ? view.start * cell : left + (view.start - 1) * cell)
    : 0;
  const viewW = interactive
    ? Math.max(cell * 3, view.span * cell + (view.start <= 0 ? left : 12))
    : width;
  const viewBox = `${viewX} 0 ${viewW} ${height}`;

  const select = (marker: { string: number; fret: number; midi: number }) => {
    if (suppressClick.current) return;
    onSelect?.(marker);
  };

  return (
    <div
      ref={stageRef}
      className="fretboard-stage w-full max-w-full overflow-hidden overscroll-x-contain"
      onPointerDown={
        interactive
          ? (event) => {
              if (event.pointerType === "mouse" && event.button !== 0) return;
              if (event.pointerType === "touch" && event.isPrimary === false) return;
              drag.current = { x: event.clientX, start: viewRef.current.start, moved: false };
              suppressClick.current = false;
              event.currentTarget.setPointerCapture(event.pointerId);
            }
          : undefined
      }
      onPointerMove={
        interactive
          ? (event) => {
              if (pinch.current) return;
              const current = drag.current;
              if (!current) return;
              if (event.pointerType === "mouse" && (event.buttons & 1) === 0) return;
              const dx = event.clientX - current.x;
              if (Math.abs(dx) > 12) {
                current.moved = true;
                suppressClick.current = true;
              }
              if (!current.moved) return;
              const widthPx = stageRef.current?.clientWidth ?? 1;
              const delta = (-dx / widthPx) * viewRef.current.span * 0.55;
              updateView(panNeckView({ ...viewRef.current, start: current.start }, neckMax, delta));
            }
          : undefined
      }
      onPointerUp={
        interactive
          ? () => {
              if (drag.current?.moved) publishLage(viewRef.current);
              drag.current = null;
            }
          : undefined
      }
      onPointerCancel={
        interactive
          ? () => {
              drag.current = null;
            }
          : undefined
      }
      onTouchStart={
        interactive
          ? (event) => {
              if (event.touches.length === 2) {
                const [a, b] = [event.touches[0], event.touches[1]];
                if (!a || !b) return;
                pinch.current = {
                  distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
                  span: viewRef.current.span,
                };
                drag.current = null;
              }
            }
          : undefined
      }
      onTouchMove={
        interactive
          ? (event) => {
              if (event.touches.length !== 2 || !pinch.current) return;
              event.preventDefault();
              const [a, b] = [event.touches[0], event.touches[1]];
              if (!a || !b || pinch.current.distance <= 0) return;
              const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
              const raw = pinch.current.distance / Math.max(1, distance);
              const eased = 1 + (raw - 1) * 0.35;
              updateView(
                zoomNeckView(
                  { start: viewRef.current.start, span: pinch.current.span },
                  neckMax,
                  eased,
                ),
              );
            }
          : undefined
      }
      onTouchEnd={
        interactive
          ? (event) => {
              if (event.touches.length < 2 && pinch.current) {
                pinch.current = null;
                publishLage(viewRef.current);
              }
            }
          : undefined
      }
    >
      <div className="fretboard-neck bg-fretboard-edge">
        <svg
          role="img"
          aria-label={label}
          viewBox={viewBox}
          width="100%"
          className="mx-auto block h-auto w-full"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id="gitarhub-wood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.36 0.055 52)" />
              <stop offset="45%" stopColor="oklch(0.28 0.05 47)" />
              <stop offset="100%" stopColor="oklch(0.22 0.042 42)" />
            </linearGradient>
            <linearGradient id="gitarhub-edge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.26 0.04 46)" />
              <stop offset="100%" stopColor="oklch(0.16 0.03 42)" />
            </linearGradient>
            <pattern id="gitarhub-grain" width="18" height="8" patternUnits="userSpaceOnUse">
              <path
                d="M0 4 C 4 2, 8 6, 18 3"
                fill="none"
                stroke="oklch(0.2 0.03 45 / 28%)"
                strokeWidth="0.7"
              />
            </pattern>
          </defs>
          <rect
            x={0}
            y={boardTop + boardHeight}
            width={width}
            height={7}
            fill="url(#gitarhub-edge)"
          />
          <rect
            x={0}
            y={boardTop}
            width={width}
            height={boardHeight}
            rx={4}
            fill="url(#gitarhub-wood)"
          />
          <rect
            x={0}
            y={boardTop}
            width={width}
            height={boardHeight}
            rx={4}
            fill="url(#gitarhub-grain)"
          />
          {INLAYS.filter((fret) => fret >= first && fret <= drawHigh).map((fret) =>
            fret % 12 === 0 ? (
              <g key={fret} className="fill-inlay">
                <circle cx={fretX(fret)} cy={stringY(4) + gap / 2} r={4} />
                <circle cx={fretX(fret)} cy={stringY(2) + gap / 2} r={4} />
              </g>
            ) : (
              <circle
                key={fret}
                className="fill-inlay"
                cx={fretX(fret)}
                cy={stringY(3) + gap / 2}
                r={4}
              />
            ),
          )}
          <rect
            x={left - 3}
            y={top}
            width={showNut ? 5 : 2.5}
            height={(STRING_COUNT - 1) * gap}
            className={showNut ? "fill-tone" : "fill-fret-wire"}
          />
          {Array.from({ length: fretCount }, (_, i) => (
            <g key={i}>
              <rect
                x={left + (i + 1) * cell - 1.2}
                y={top}
                width={2.2}
                height={(STRING_COUNT - 1) * gap}
                className="fill-fret-wire"
              />
              <rect
                x={left + (i + 1) * cell - 0.3}
                y={top}
                width={0.6}
                height={(STRING_COUNT - 1) * gap}
                fill="oklch(0.92 0.01 90 / 35%)"
              />
            </g>
          ))}
          {Array.from({ length: STRING_COUNT }, (_, string) => (
            <line
              key={string}
              x1={left - 3}
              x2={width - 8}
              y1={stringY(string)}
              y2={stringY(string)}
              className="stroke-guitar-string"
              strokeWidth={0.8 + (STRING_COUNT - 1 - string) * 0.3}
            />
          ))}
          {Array.from({ length: fretCount }, (_, i) => (
            <text
              key={i}
              x={left + (i + 0.5) * cell}
              y={height - 6}
              textAnchor="middle"
              className="fill-muted-foreground font-mono text-[9px]"
            >
              {first + i}
            </text>
          ))}
          {pickAny &&
            onSelect &&
            Array.from({ length: STRING_COUNT }, (_, string) =>
              Array.from({ length: drawHigh - (showNut ? 0 : first) + 1 }, (_, index) => {
                const fret = (showNut ? 0 : first) + index;
                return (
                  <circle
                    key={`pick-${string}-${fret}`}
                    cx={fretX(fret)}
                    cy={stringY(string)}
                    r={13}
                    className="cursor-pointer fill-transparent"
                    onClick={() => select({ string, fret, midi: pitchAt(string, fret) })}
                  />
                );
              }),
            )}
          {markers.map((marker) => {
            const cx = fretX(marker.fret);
            const cy = stringY(marker.string);
            const isSelected = selected?.string === marker.string && selected.fret === marker.fret;
            const showLabel =
              showLabels ||
              revealed.some(
                (place) => place.string === marker.string && place.fret === marker.fret,
              );
            const { fill, text } = MARKER_STYLE[marker.kind];
            return (
              <motion.g
                key={`${marker.string}-${marker.midi}`}
                data-testid="fret-marker"
                data-string={marker.string}
                data-fret={marker.fret}
                data-midi={marker.midi}
                data-played={marker.played}
                data-target={marker.target}
                onClick={onSelect ? () => select(marker) : undefined}
                className={onSelect ? "cursor-pointer" : undefined}
                initial={false}
                animate={{
                  x: cx,
                  y: cy,
                  opacity: marker.kind === "scale" && !marker.played && !marker.target ? 0.82 : 1,
                }}
                transition={reduced ? { duration: 0 } : { duration: 0.28, ease: "easeOut" }}
              >
                {marker.target && (
                  <circle
                    cx={0}
                    cy={0}
                    r={14}
                    className="target-pulse fill-none stroke-target"
                    strokeWidth={2.2}
                  />
                )}
                {isSelected && (
                  <circle
                    cx={0}
                    cy={0}
                    r={14}
                    className="fill-none stroke-foreground"
                    strokeWidth={2}
                  />
                )}
                <circle
                  cx={0}
                  cy={0}
                  r={marker.kind === "scale" ? 9.5 : 11}
                  className={fill}
                  stroke={
                    marker.played
                      ? "var(--played)"
                      : marker.kind === "root"
                        ? "oklch(0.55 0.1 70)"
                        : "none"
                  }
                  strokeWidth={marker.played ? 2.4 : marker.kind === "root" ? 1.2 : 0}
                />
                {showLabel && (
                  <text
                    x={0}
                    y={3}
                    textAnchor="middle"
                    className={`${text} text-[11px] font-semibold`}
                  >
                    {marker.label}
                  </text>
                )}
              </motion.g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function FretboardLegend({
  withTarget = true,
  withPlayed = true,
  withScale = true,
  withChord = true,
}: {
  withTarget?: boolean;
  withPlayed?: boolean;
  withScale?: boolean;
  withChord?: boolean;
}) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {withChord && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-primary" />
          Grundton des Akkords
        </li>
      )}
      {withChord && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-tone" />
          weiterer Akkordton
        </li>
      )}
      {withScale && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-scale-note" />
          Ton der Tonleiter
        </li>
      )}
      {withPlayed && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-played bg-tone" />
          gespielter Griff
        </li>
      )}
      {withTarget && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-target" />
          Zielton
        </li>
      )}
    </ul>
  );
}
