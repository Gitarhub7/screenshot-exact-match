import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { FretMarker } from "@/music/guitar/tab";
import { STRING_COUNT, pitchAt, stringName } from "@/music/guitar/fretboard";
import type { Naming } from "@/music/core/theory";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { neckLayout } from "@/lib/neck-layout";
import {
  fretRange,
  lageFromView,
  lageWindow,
  panNeckView,
  snapNeckView,
  viewFromWindow,
  zoomNeckView,
  type NeckView,
} from "@/lib/neck-view";

const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const MARKER_STYLE = {
  root: { fill: "fill-primary", text: "fill-primary-foreground" },
  tone: { fill: "fill-tone", text: "fill-tone-foreground" },
  scale: { fill: "fill-fret-scale", text: "fill-fret-scale-foreground" },
} as const;
const STRINGS = Array.from({ length: STRING_COUNT }, (_, string) => string);
const DEFAULT_WIDTH = 960;

const rangeKey = (low: number, high: number) => `${low}-${high}`;

/**
 * A view the user panned or zoomed by hand. It only lives while the props still
 * describe the Lage it started from, or a Lage this gesture itself reported.
 */
interface ManualView {
  view: NeckView;
  source: string;
  pending: string[];
  resetKey: string | number | undefined;
  maxFret: number;
}

function reconcile(
  manual: ManualView | null,
  source: string,
  resetKey: string | number | undefined,
  maxFret: number,
): ManualView | null {
  if (!manual || manual.resetKey !== resetKey || manual.maxFret !== maxFret) return null;
  if (manual.source === source) return manual;
  const index = manual.pending.indexOf(source);
  if (index < 0) return null;
  return { ...manual, source, pending: manual.pending.slice(index + 1) };
}

interface Props {
  markers: FretMarker[];
  /** For interactive boards, pass the range from `lageWindow`. */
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
  /** Changes when the Lage dropdown is used; discards a hand-panned view. */
  resetKey?: string | number;
  allowWholeLage?: boolean;
  onLageChange?: (lage: number | null) => void;
}

/** Dark wooden fretboard, low E at the bottom. Everything shown comes from the marker list. */
export function Fretboard({
  markers,
  lowFret,
  highFret,
  naming,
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
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const neckMax = maxFret ?? highFret;
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null);
  const pinch = useRef<{ distance: number; view: NeckView } | null>(null);
  const suppressClick = useRef(false);
  const lageTimer = useRef<number | null>(null);
  const [available, setAvailable] = useState(DEFAULT_WIDTH);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const next = Math.floor(stage.clientWidth);
      if (next > 0) setAvailable(next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // The view is derived from the props on every render, so a Lage that arrives
  // later (asynchronous URL update) moves the board in that same render.
  const source = rangeKey(lowFret, highFret);
  const [stored, setStored] = useState<ManualView | null>(null);
  const manual = reconcile(stored, source, resetKey, neckMax);
  if (manual !== stored) setStored(manual);
  const base = viewFromWindow(lowFret, highFret, neckMax);
  const view = manual?.view ?? base;

  const manualRef = useRef(manual);
  manualRef.current = manual;
  const latest = useRef({ source, resetKey, neckMax, base, allowWholeLage, onLageChange });
  latest.current = { source, resetKey, neckMax, base, allowWholeLage, onLageChange };

  const cancelGesture = useCallback(() => {
    drag.current = null;
    pinch.current = null;
    if (lageTimer.current !== null) window.clearTimeout(lageTimer.current);
    lageTimer.current = null;
  }, []);

  const hasManual = manual !== null;
  useEffect(() => {
    if (!hasManual) cancelGesture();
  }, [hasManual, source, resetKey, neckMax, cancelGesture]);

  const currentView = () => manualRef.current?.view ?? latest.current.base;

  const store = (next: ManualView | null) => {
    manualRef.current = next;
    setStored(next);
  };

  const updateView = (next: NeckView) => {
    const now = latest.current;
    store({
      view: next,
      source: manualRef.current?.source ?? now.source,
      pending: manualRef.current?.pending ?? [],
      resetKey: now.resetKey,
      maxFret: now.neckMax,
    });
  };

  const settle = (keepRaw = false) => {
    const current = manualRef.current;
    if (!current) return;
    const now = latest.current;
    const snapped = snapNeckView(current.view, now.neckMax);
    const lage = lageFromView(snapped, now.neckMax, now.allowWholeLage);
    const expected = rangeKey(...lageWindow(lage, now.neckMax));
    const target = current.pending.at(-1) ?? current.source;
    const changes = Boolean(now.onLageChange) && expected !== target;
    store({
      ...current,
      view: keepRaw ? current.view : snapped,
      pending: changes ? [...current.pending, expected] : current.pending,
    });
    if (changes) now.onLageChange?.(lage);
  };

  const [low, high] = interactive ? fretRange(snapNeckView(view, neckMax)) : [lowFret, highFret];
  const layout = neckLayout(available, low, high);
  const { cell, gap, radius, ring, fretX, wireX, stringY, boardTop, boardBottom } = layout;
  const boardHeight = boardBottom - boardTop;
  const first = Math.max(1, low);
  const frets = Array.from({ length: high - low + 1 }, (_, index) => low + index);
  const pannable = interactive && !layout.scrolls;

  const gesture = useRef({ currentView, updateView, settle, pannable });
  gesture.current = { currentView, updateView, settle, pannable };

  useEffect(() => {
    if (!interactive) return;
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      const pinchZoom = event.ctrlKey || event.metaKey;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY) + 1;
      if (!pinchZoom && !horizontal) return;
      if (horizontal && !gesture.current.pannable) return;
      event.preventDefault();
      const limit = latest.current.neckMax;
      let next = gesture.current.currentView();
      if (horizontal) {
        if (Math.abs(event.deltaX) < 4) return;
        next = panNeckView(next, limit, event.deltaX / 140);
      } else {
        const rect = stage.getBoundingClientRect();
        const anchor = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5;
        const step = Math.max(-0.018, Math.min(0.018, event.deltaY * 0.00045));
        if (Math.abs(step) < 0.002) return;
        next = zoomNeckView(next, limit, 1 + step, anchor);
      }
      gesture.current.updateView(next);
      if (lageTimer.current !== null) window.clearTimeout(lageTimer.current);
      lageTimer.current = window.setTimeout(() => {
        lageTimer.current = null;
        // Keep the unrounded value so small wheel steps add up.
        gesture.current.settle(true);
      }, 180);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      stage.removeEventListener("wheel", onWheel);
      cancelGesture();
    };
  }, [interactive, cancelGesture]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
  }, [source]);

  const select = (marker: { string: number; fret: number; midi: number }) => {
    if (suppressClick.current) return;
    onSelect?.(marker);
  };

  const endDrag = () => {
    if (drag.current?.moved) settle();
    drag.current = null;
  };

  const inlayRadius = Math.max(2.5, Math.min(5, (gap - radius * 2) / 2 - 2.5));
  const woodLeft = layout.boardLeft - (layout.showNut ? 0 : 4);
  const woodWidth = layout.boardRight + 4 - woodLeft;

  return (
    <div
      ref={stageRef}
      className="fretboard-stage w-full max-w-full overflow-hidden overscroll-x-contain"
      data-testid="fretboard"
      data-low-fret={low}
      data-high-fret={high}
      onPointerDown={
        pannable
          ? (event) => {
              if (event.pointerType === "mouse" && event.button !== 0) return;
              if (event.pointerType === "touch" && event.isPrimary === false) return;
              drag.current = { x: event.clientX, start: currentView().start, moved: false };
              suppressClick.current = false;
            }
          : () => {
              suppressClick.current = false;
            }
      }
      onPointerMove={
        pannable
          ? (event) => {
              if (pinch.current) return;
              const current = drag.current;
              if (!current) return;
              if (event.pointerType === "mouse" && (event.buttons & 1) === 0) return;
              const dx = event.clientX - current.x;
              if (!current.moved && Math.abs(dx) > 12) {
                current.moved = true;
                suppressClick.current = true;
                event.currentTarget.setPointerCapture?.(event.pointerId);
              }
              if (!current.moved) return;
              const delta = (-dx / cell) * 0.8;
              updateView(panNeckView({ ...currentView(), start: current.start }, neckMax, delta));
            }
          : undefined
      }
      onPointerUp={pannable ? endDrag : undefined}
      onPointerCancel={pannable ? endDrag : undefined}
      onTouchStart={
        interactive
          ? (event) => {
              if (event.touches.length === 2) {
                const [a, b] = [event.touches[0], event.touches[1]];
                if (!a || !b) return;
                pinch.current = {
                  distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
                  view: currentView(),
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
              const [a, b] = [event.touches[0], event.touches[1]];
              if (!a || !b || pinch.current.distance <= 0) return;
              const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
              const raw = pinch.current.distance / Math.max(1, distance);
              const eased = 1 + (raw - 1) * 0.35;
              updateView(zoomNeckView(pinch.current.view, neckMax, eased));
            }
          : undefined
      }
      onTouchEnd={
        interactive
          ? (event) => {
              if (event.touches.length < 2 && pinch.current) {
                pinch.current = null;
                settle();
              }
            }
          : undefined
      }
    >
      <div
        className="fretboard-neck flex bg-fretboard-edge select-none"
        style={{ touchAction: pannable ? "pan-y" : "auto" }}
      >
        <svg
          aria-hidden
          width={layout.gutter}
          height={layout.height}
          viewBox={`0 0 ${layout.gutter} ${layout.height}`}
          className="block shrink-0"
        >
          {STRINGS.map((string) => (
            <text
              key={string}
              data-testid="string-name"
              x={layout.gutter / 2 + 2}
              y={stringY(string)}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={layout.numberSize + 1}
              className="fill-foreground/85 font-mono font-semibold"
            >
              {stringName(string, naming)}
            </text>
          ))}
        </svg>
        <div
          ref={scrollRef}
          className={`relative min-w-0 flex-1 overscroll-x-contain ${layout.scrolls ? "snap-x snap-mandatory overflow-x-auto" : "overflow-hidden"}`}
          style={layout.scrolls ? { marginInline: layout.scrollPad } : undefined}
          tabIndex={layout.scrolls ? 0 : undefined}
        >
          {layout.scrolls &&
            frets.map((fret) => (
              <span
                key={fret}
                aria-hidden
                className="pointer-events-none absolute top-0 h-px w-px snap-start"
                style={{ left: fret === 0 ? 0 : wireX(fret - 1) }}
              />
            ))}
          <svg
            role="img"
            aria-label={label}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            width={layout.width}
            height={layout.height}
            className="block"
            style={layout.scrolls ? undefined : { width: "100%", height: "auto" }}
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="oklch(0.36 0.055 52)" />
                <stop offset="45%" stopColor="oklch(0.28 0.05 47)" />
                <stop offset="100%" stopColor="oklch(0.22 0.042 42)" />
              </linearGradient>
              <linearGradient id={`${uid}-edge`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="oklch(0.26 0.04 46)" />
                <stop offset="100%" stopColor="oklch(0.16 0.03 42)" />
              </linearGradient>
              <pattern id={`${uid}-grain`} width="18" height="8" patternUnits="userSpaceOnUse">
                <path
                  d="M0 4 C 4 2, 8 6, 18 3"
                  fill="none"
                  stroke="oklch(0.2 0.03 45 / 28%)"
                  strokeWidth="0.7"
                />
              </pattern>
            </defs>
            <rect
              x={woodLeft}
              y={boardTop + layout.edge}
              width={woodWidth}
              height={boardHeight}
              rx={5}
              fill={`url(#${uid}-edge)`}
            />
            <rect
              x={woodLeft}
              y={boardTop}
              width={woodWidth}
              height={boardHeight}
              rx={5}
              fill={`url(#${uid}-wood)`}
            />
            <rect
              x={woodLeft}
              y={boardTop}
              width={woodWidth}
              height={boardHeight}
              rx={5}
              fill={`url(#${uid}-grain)`}
            />
            {frets
              .filter((fret) => INLAYS.includes(fret))
              .map((fret) => (
                <g key={fret} data-testid="fret-inlay" data-fret={fret} className="fill-inlay">
                  {(fret % 12 === 0 ? [4, 2] : [3]).map((string) => (
                    <ellipse
                      key={string}
                      cx={fretX(fret)}
                      cy={stringY(string) + gap / 2}
                      rx={Math.min(cell * 0.2, inlayRadius * 2.4)}
                      ry={inlayRadius}
                    />
                  ))}
                </g>
              ))}
            {Array.from({ length: high - first + 2 }, (_, index) => {
              const fret = first - 1 + index;
              const nut = fret === 0;
              const wire = nut ? 6 : 3;
              return (
                <g key={fret} data-testid={nut ? "fret-nut" : "fret-wire"} data-fret={fret}>
                  <rect
                    x={wireX(fret) - wire / 2}
                    y={boardTop}
                    width={wire}
                    height={boardHeight}
                    className={nut ? "fill-tone" : "fill-fret-wire"}
                    opacity={nut ? 1 : 0.75}
                  />
                </g>
              );
            })}
            {STRINGS.map((string) => (
              <line
                key={string}
                data-testid="fret-string"
                x1={woodLeft}
                x2={woodLeft + woodWidth}
                y1={stringY(string)}
                y2={stringY(string)}
                className="stroke-guitar-string"
                strokeOpacity={0.7}
                strokeWidth={1 + (STRING_COUNT - 1 - string) * 0.35}
              />
            ))}
            {frets.map((fret) => {
              const inlay = INLAYS.includes(fret);
              const x = fretX(fret);
              return (
                <g key={fret}>
                  <text
                    data-testid="fret-number"
                    data-fret={fret}
                    x={x}
                    y={layout.numberY}
                    textAnchor="middle"
                    fontSize={layout.numberSize}
                    className={`font-mono ${inlay ? "fill-foreground font-bold" : "fill-foreground/70 font-medium"}`}
                  >
                    {fret}
                  </text>
                  {inlay &&
                    (fret % 12 === 0 ? [-4, 4] : [0]).map((offset) => (
                      <circle
                        key={offset}
                        cx={x + offset}
                        cy={layout.numberY + 6}
                        r={2}
                        className="fill-inlay"
                      />
                    ))}
                </g>
              );
            })}
            {pickAny &&
              onSelect &&
              STRINGS.map((string) =>
                frets.map((fret) => (
                  <circle
                    key={`pick-${string}-${fret}`}
                    cx={fretX(fret)}
                    cy={stringY(string)}
                    r={Math.min(gap / 2, cell / 2)}
                    className="cursor-pointer fill-transparent"
                    onClick={() => select({ string, fret, midi: pitchAt(string, fret) })}
                  />
                )),
              )}
            {markers
              .filter((marker) => marker.fret >= low && marker.fret <= high)
              .map((marker) => {
                const isSelected =
                  selected?.string === marker.string && selected.fret === marker.fret;
                const showLabel =
                  showLabels ||
                  revealed.some(
                    (place) => place.string === marker.string && place.fret === marker.fret,
                  );
                const { fill, text } = MARKER_STYLE[marker.kind];
                const r = marker.kind === "scale" ? radius * 0.92 : radius;
                return (
                  <g
                    key={`${marker.string}-${marker.midi}`}
                    transform={`translate(${fretX(marker.fret)} ${stringY(marker.string)})`}
                    data-testid="fret-marker"
                    data-string={marker.string}
                    data-fret={marker.fret}
                    data-midi={marker.midi}
                    data-played={marker.played}
                    data-target={marker.target}
                    onClick={onSelect ? () => select(marker) : undefined}
                    className={onSelect ? "cursor-pointer" : undefined}
                  >
                    {marker.target && (
                      <circle
                        r={ring}
                        className="target-pulse fill-none stroke-target"
                        strokeWidth={2.5}
                      />
                    )}
                    {isSelected && (
                      <circle r={ring} className="fill-none stroke-foreground" strokeWidth={2} />
                    )}
                    <motion.g
                      key={marker.kind}
                      initial={reduced ? false : { opacity: 0.55 }}
                      animate={{ opacity: 1 }}
                      transition={reduced ? { duration: 0 } : { duration: 0.22, ease: "easeOut" }}
                    >
                      <circle
                        r={r}
                        className={fill}
                        stroke={
                          marker.played
                            ? "var(--played)"
                            : marker.kind === "root"
                              ? "oklch(0.55 0.1 70)"
                              : "var(--fretboard-edge)"
                        }
                        strokeWidth={marker.played ? 3 : 1.5}
                      />
                      {showLabel && (
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={
                            marker.label.length > 2 ? layout.fontSize * 0.8 : layout.fontSize
                          }
                          className={`${text} font-bold`}
                        >
                          {marker.label}
                        </text>
                      )}
                    </motion.g>
                  </g>
                );
              })}
          </svg>
        </div>
      </div>
      {layout.scrolls && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          Zur Seite scrollen, um alle Bünde von {low} bis {high} zu sehen.
        </p>
      )}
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
          <span className="size-3 rounded-full bg-fret-scale" />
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
