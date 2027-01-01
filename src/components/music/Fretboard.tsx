import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { FretMarker } from "@/music/guitar/tab";
import { STRING_COUNT, pitchAt, stringName } from "@/music/guitar/fretboard";
import type { Naming } from "@/music/core/theory";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  GLIDE_DECAY,
  MAX_GLIDE_SLOTS,
  WHEEL_GESTURE_GAP,
  clamp,
  releaseVelocity,
  wheelPan,
  wheelPixels,
  type DragSample,
  type WheelAxis,
} from "@/lib/neck-gesture";
import { neckLayout } from "@/lib/neck-layout";
import {
  fretRange,
  lageFromView,
  lageWindow,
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
const DRAG_THRESHOLD = 6;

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

interface Drag {
  id: number;
  x: number;
  y: number;
  start: number;
  moved: boolean;
  /** The press interrupted a glide or a pending report. */
  interrupted: boolean;
  samples: DragSample[];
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
  /** Extra class on the perspective stage, e.g. the stronger homepage tilt. */
  stageClassName?: string;
  /** Larger note dots so names stay readable on a strongly tilted board. */
  emphasis?: boolean;
  /** Keep a short window fully visible; panning stays optional. */
  fitWindow?: boolean;
}

/** Dark wooden fretboard, low E at the bottom. Everything shown comes from the marker list. */
export const Fretboard = memo(function Fretboard({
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
  stageClassName,
  emphasis = false,
  fitWindow = false,
}: Props) {
  const reduced = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const neckMax = maxFret ?? highFret;
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const pinch = useRef<{ distance: number; view: NeckView } | null>(null);
  const suppressClick = useRef(false);
  const lageTimer = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const easeTarget = useRef<number | null>(null);
  const [available, setAvailable] = useState(DEFAULT_WIDTH);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      let next = stage.clientWidth;
      for (let node = stage.parentElement; node; node = node.parentElement) {
        const width = node.clientWidth;
        if (width > 0) next = next > 0 ? Math.min(next, width) : width;
      }
      next = Math.floor(next);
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
  const base: NeckView = interactive
    ? viewFromWindow(lowFret, highFret, neckMax)
    : { start: lowFret, span: highFret - lowFret + 1 };
  const neckLow = interactive ? 0 : lowFret;
  const neckEnd = (interactive ? neckMax : highFret) + 1;

  /** Keeps the visible slice inside the neck without rounding to whole frets. */
  const layoutFor = (span: number) =>
    neckLayout(available, span, { hero: emphasis, fit: fitWindow && span <= 8 });
  const fit = (next: NeckView): NeckView => {
    const { visible } = layoutFor(next.span);
    return { start: clamp(next.start, neckLow, neckEnd - visible), span: next.span };
  };
  const view = fit(manual?.view ?? base);

  const manualRef = useRef(manual);
  manualRef.current = manual;
  const latest = useRef({ source, resetKey, neckMax, base, allowWholeLage, onLageChange });
  latest.current = { source, resetKey, neckMax, base, allowWholeLage, onLageChange };

  const stopMotion = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    easeTarget.current = null;
  }, []);

  const clearTimer = useCallback(() => {
    if (lageTimer.current !== null) window.clearTimeout(lageTimer.current);
    lageTimer.current = null;
  }, []);

  const cancelGesture = useCallback(() => {
    drag.current = null;
    pinch.current = null;
    stopMotion();
    clearTimer();
  }, [stopMotion, clearTimer]);

  const hasManual = manual !== null;
  useEffect(() => {
    if (!hasManual) cancelGesture();
  }, [hasManual, source, resetKey, neckMax, cancelGesture]);

  const currentView = () => fit(manualRef.current?.view ?? latest.current.base);

  const store = (next: ManualView | null) => {
    manualRef.current = next;
    setStored(next);
  };

  const updateView = (next: NeckView) => {
    const now = latest.current;
    store({
      view: fit(next),
      source: manualRef.current?.source ?? now.source,
      pending: manualRef.current?.pending ?? [],
      resetKey: now.resetKey,
      maxFret: now.neckMax,
    });
  };

  /** Reports the nearest Lage. The view stays exactly where the gesture left it. */
  const settle = () => {
    clearTimer();
    const current = manualRef.current;
    if (!current || !interactive) return;
    const now = latest.current;
    const lage = lageFromView(current.view, now.neckMax, now.allowWholeLage);
    const expected = rangeKey(...lageWindow(lage, now.neckMax));
    const target = current.pending.at(-1) ?? current.source;
    if (!now.onLageChange || expected === target) return;
    store({ ...current, pending: [...current.pending, expected] });
    now.onLageChange(lage);
  };

  const settleSoon = () => {
    clearTimer();
    lageTimer.current = window.setTimeout(() => gesture.current.settle(), 180);
  };

  const layout = layoutFor(view.span);
  const { cell, gap, fretX, wireX, slotX, stringY, boardTop, boardBottom } = layout;
  const radius = emphasis ? Math.min(layout.radius * 1.12, 22) : layout.radius;
  const ring = emphasis ? radius + 4 : layout.ring;
  const noteSize = emphasis ? Math.min(layout.fontSize * 1.12, 20) : layout.fontSize;
  const pannable = interactive || layout.clipped;

  const slotPixels = () =>
    neckLayout(available, currentView().span, {
      hero: emphasis,
      fit: fitWindow && currentView().span <= 8,
    }).cell;

  const moveTo = (start: number) => updateView({ ...currentView(), start });

  const glide = (pixelsPerMs: number) => {
    stopMotion();
    // Distance left to travel; exponential decay covers speed * GLIDE_DECAY in total.
    const limit = MAX_GLIDE_SLOTS / GLIDE_DECAY;
    let speed = clamp(-pixelsPerMs / slotPixels(), -limit, limit);
    if (reduced || speed === 0) return settle();
    let last = performance.now();
    const step = (time: number) => {
      const elapsed = clamp(time - last, 0, 50);
      last = time;
      const decay = Math.exp(-elapsed / GLIDE_DECAY);
      const before = currentView().start;
      const wanted = before + speed * GLIDE_DECAY * (1 - decay);
      moveTo(wanted);
      speed *= decay;
      const blocked = Math.abs(currentView().start - wanted) > 1e-6;
      if (blocked || Math.abs(speed) * slotPixels() < 0.02) {
        frame.current = null;
        gesture.current.settle();
        return;
      }
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  /** Eases toward a target for coarse input such as mouse-wheel notches or arrow keys. */
  const easeBy = (slots: number) => {
    const from = easeTarget.current ?? currentView().start;
    const target = fit({ ...currentView(), start: from + slots }).start;
    stopMotion();
    if (reduced) {
      moveTo(target);
      return settleSoon();
    }
    clearTimer();
    easeTarget.current = target;
    let last = performance.now();
    const step = (time: number) => {
      const elapsed = clamp(time - last, 0, 50);
      last = time;
      const before = currentView().start;
      const rest = target - before;
      if (Math.abs(rest) * slotPixels() < 0.5) {
        moveTo(target);
        frame.current = null;
        easeTarget.current = null;
        gesture.current.settleSoon();
        return;
      }
      moveTo(before + rest * (1 - Math.exp(-elapsed / 70)));
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const zoom = (from: NeckView, factor: number, anchor = 0.5) => {
    const shown = neckLayout(available, from.span, {
      hero: emphasis,
      fit: fitWindow && from.span <= 8,
    }).visible;
    const zoomed = zoomNeckView({ start: from.start, span: shown }, neckMax, factor, anchor);
    // Zooming out past what fits legibly means the whole neck.
    const span = neckLayout(available, zoomed.span, {
      hero: emphasis,
      fit: fitWindow && zoomed.span <= 8,
    }).clipped
      ? neckMax + 1
      : zoomed.span;
    const visible = neckLayout(available, span, {
      hero: emphasis,
      fit: fitWindow && span <= 8,
    }).visible;
    const focus = from.start + shown * anchor;
    updateView({ start: focus - visible * anchor, span });
  };

  const gesture = useRef({ currentView, moveTo, easeBy, zoom, settle, settleSoon, slotPixels });
  gesture.current = { currentView, moveTo, easeBy, zoom, settle, settleSoon, slotPixels };

  useEffect(() => {
    if (!pannable) return;
    const stage = stageRef.current;
    if (!stage) return;
    let axis: WheelAxis | null = null;
    let lastWheel = -Infinity;
    const onWheel = (event: WheelEvent) => {
      const api = gesture.current;
      if (event.ctrlKey || event.metaKey) {
        if (!interactive) return;
        event.preventDefault();
        const rect = (svgRef.current ?? stage).getBoundingClientRect();
        const anchor = rect.width > 0 ? clamp((event.clientX - rect.left) / rect.width, 0, 1) : 0.5;
        const delta = wheelPixels(event.deltaY, event.deltaMode);
        const step = clamp(delta * 0.004, -0.08, 0.08);
        if (step === 0) return;
        stopMotion();
        api.zoom(api.currentView(), 1 + step, anchor);
        api.settleSoon();
        return;
      }
      const now = performance.now();
      if (now - lastWheel > WHEEL_GESTURE_GAP) axis = null;
      if (event.deltaX === 0 && event.deltaY === 0) {
        if (axis === "x") event.preventDefault();
        return;
      }
      const result = wheelPan(event, axis);
      axis = result.axis;
      lastWheel = now;
      if (result.pan === null) return;
      // Also keeps the browser from treating the swipe as back/forward navigation.
      event.preventDefault();
      const slots = result.pan / api.slotPixels();
      const notch = event.deltaMode !== 0 || (event.shiftKey && Math.abs(result.pan) >= 50);
      if (notch) {
        api.easeBy(slots);
        return;
      }
      // Trackpads deliver small steps and their own inertia, so follow them directly.
      if (easeTarget.current !== null) api.moveTo(easeTarget.current);
      stopMotion();
      api.moveTo(api.currentView().start + slots);
      api.settleSoon();
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [pannable, interactive, stopMotion]);

  useEffect(() => cancelGesture, [cancelGesture]);

  const select = (marker: { string: number; fret: number; midi: number }) => {
    if (suppressClick.current) return;
    onSelect?.(marker);
  };
  const selectRef = useRef(select);
  selectRef.current = select;

  const endDrag = (withGlide: boolean) => {
    const current = drag.current;
    drag.current = null;
    if (!current) return;
    if (current.moved && withGlide) glide(releaseVelocity(current.samples, performance.now()));
    else if (current.moved || current.interrupted) settle();
  };

  const [low, high] = interactive ? fretRange(snapNeckView(view, neckMax)) : [lowFret, highFret];
  const firstDrawn = Math.max(neckLow, Math.floor(view.start + 1e-6));
  const lastDrawn = Math.min(neckEnd - 1, Math.ceil(view.start + layout.visible - 1e-6) - 1);
  const boardHeight = boardBottom - boardTop;
  const stringsHeight = (STRING_COUNT - 1) * gap;
  const selectable = Boolean(onSelect);

  // The drawing only changes when another fret enters the slice; panning just moves the viewBox.
  const drawing = useMemo(() => {
    const frets = Array.from({ length: lastDrawn - firstDrawn + 1 }, (_, i) => firstDrawn + i);
    const scale = gap / 26;
    const woodLeft = slotX(neckLow) - 8;
    const woodWidth = slotX(neckEnd) + 8 - woodLeft;
    const wireLeft = neckLow === 0 ? wireX(0) : slotX(neckLow);
    const wires = frets.filter((fret) => fret > 0).map((fret) => fret);
    if (firstDrawn === neckLow && neckLow > 0) wires.unshift(neckLow - 1);
    else if (firstDrawn > neckLow && firstDrawn > 1) wires.unshift(firstDrawn - 1);
    const wire = 2.2 * scale;
    return (
      <>
        <rect
          x={woodLeft}
          y={boardBottom - 4}
          width={woodWidth}
          height={layout.edge + 4}
          fill={`url(#${uid}-edge)`}
        />
        <rect
          x={woodLeft}
          y={boardTop}
          width={woodWidth}
          height={boardHeight}
          fill={`url(#${uid}-wood)`}
        />
        <rect
          x={woodLeft}
          y={boardTop}
          width={woodWidth}
          height={boardHeight}
          fill={`url(#${uid}-grain)`}
        />
        {frets
          .filter((fret) => INLAYS.includes(fret))
          .map((fret) => (
            <g key={fret} data-testid="fret-inlay" data-fret={fret} className="fill-inlay">
              {(fret % 12 === 0 ? [4, 2] : [3]).map((string) => (
                <circle
                  key={string}
                  cx={fretX(fret)}
                  cy={stringY(string) + gap / 2}
                  r={3.6 * scale}
                />
              ))}
            </g>
          ))}
        {neckLow === 0 && firstDrawn <= 1 && (
          <rect
            data-testid="fret-nut"
            x={wireX(0) - 3.5}
            y={stringY(STRING_COUNT - 1)}
            width={7}
            height={stringsHeight}
            className="fill-tone"
          />
        )}
        {wires.map((fret) => {
          const x = clamp(wireX(fret), slotX(neckLow) + wire / 2, slotX(neckEnd) - wire / 2);
          return (
            <g key={fret} data-testid="fret-wire" data-fret={fret}>
              <rect
                x={x - wire / 2}
                y={stringY(STRING_COUNT - 1)}
                width={wire}
                height={stringsHeight}
                className="fill-fret-wire"
              />
              <rect
                x={x - 0.3 * scale}
                y={stringY(STRING_COUNT - 1)}
                width={0.6 * scale}
                height={stringsHeight}
                fill="oklch(0.92 0.01 90 / 35%)"
              />
            </g>
          );
        })}
        {STRINGS.map((string) => (
          <line
            key={string}
            data-testid="fret-string"
            x1={wireLeft}
            x2={slotX(neckEnd)}
            y1={stringY(string)}
            y2={stringY(string)}
            className="stroke-guitar-string"
            strokeWidth={(0.7 + (STRING_COUNT - 1 - string) * 0.26) * scale}
          />
        ))}
        {frets.map((fret) => (
          <text
            key={fret}
            data-testid="fret-number"
            data-fret={fret}
            x={fretX(fret)}
            y={layout.numberY}
            textAnchor="middle"
            fontSize={layout.numberSize}
            className={`font-mono ${INLAYS.includes(fret) ? "fill-foreground font-bold" : "fill-foreground/75 font-medium"}`}
          >
            {fret}
          </text>
        ))}
        {pickAny &&
          selectable &&
          STRINGS.map((string) =>
            frets.map((fret) => (
              <circle
                key={`pick-${string}-${fret}`}
                cx={fretX(fret)}
                cy={stringY(string)}
                r={Math.min(gap / 2, cell / 2)}
                className="cursor-pointer fill-transparent"
                onClick={() => selectRef.current({ string, fret, midi: pitchAt(string, fret) })}
              />
            )),
          )}
        {markers
          .filter((marker) => marker.fret >= firstDrawn && marker.fret <= lastDrawn)
          .map((marker) => {
            const isSelected = selected?.string === marker.string && selected.fret === marker.fret;
            const showLabel =
              showLabels ||
              revealed.some(
                (place) => place.string === marker.string && place.fret === marker.fret,
              );
            const { fill, text } = MARKER_STYLE[marker.kind];
            const r = marker.kind === "scale" ? radius * 0.9 : radius;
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
                onClick={selectable ? () => selectRef.current(marker) : undefined}
                className={selectable ? "cursor-pointer" : undefined}
              >
                {marker.target && (
                  <circle
                    r={ring}
                    className="target-pulse fill-none stroke-target"
                    strokeWidth={2.6}
                  />
                )}
                {isSelected && (
                  <circle r={ring} className="fill-none stroke-foreground" strokeWidth={2.4} />
                )}
                <g key={marker.kind} className="fret-marker-in">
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
                    strokeWidth={marker.played ? 3.2 : 1.5}
                  />
                  {showLabel && (
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={marker.label.length > 2 ? noteSize * 0.8 : noteSize}
                      className={`${text} font-bold`}
                    >
                      {marker.label}
                    </text>
                  )}
                </g>
              </g>
            );
          })}
      </>
    );
    // `layout` is fully determined by `available` and `view.span`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    available,
    view.span,
    firstDrawn,
    lastDrawn,
    neckLow,
    neckEnd,
    uid,
    markers,
    selected,
    showLabels,
    revealed,
    pickAny,
    selectable,
    emphasis,
    noteSize,
    radius,
    ring,
  ]);

  return (
    <div
      ref={stageRef}
      className={`fretboard-stage w-full min-w-0 max-w-full overscroll-x-contain${stageClassName ? ` ${stageClassName}` : ""}`}
      data-testid="fretboard"
      data-low-fret={low}
      data-high-fret={high}
      data-view-start={Math.round(view.start * 1000) / 1000}
    >
      <div
        className="fretboard-neck flex bg-fretboard-edge select-none"
        style={{ width: layout.gutter + layout.width, touchAction: pannable ? "pan-y" : "auto" }}
        tabIndex={pannable ? 0 : undefined}
        role={pannable ? "group" : undefined}
        aria-label={pannable ? `${label}. Mit den Pfeiltasten verschieben.` : undefined}
        onKeyDown={
          pannable
            ? (event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                easeBy(event.key === "ArrowRight" ? 1 : -1);
              }
            : undefined
        }
        onPointerDown={
          pannable
            ? (event) => {
                if (event.pointerType === "mouse" && event.button !== 0) return;
                if (event.pointerType === "touch" && event.isPrimary === false) return;
                const gliding = frame.current !== null;
                const interrupted = gliding || lageTimer.current !== null;
                stopMotion();
                clearTimer();
                suppressClick.current = gliding;
                drag.current = {
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                  start: currentView().start,
                  moved: false,
                  interrupted,
                  samples: [{ x: event.clientX, t: performance.now() }],
                };
              }
            : undefined
        }
        onPointerMove={
          pannable
            ? (event) => {
                const current = drag.current;
                if (pinch.current || !current || current.id !== event.pointerId) return;
                if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
                  endDrag(false);
                  return;
                }
                const dx = event.clientX - current.x;
                const dy = event.clientY - current.y;
                if (!current.moved) {
                  if (Math.abs(dx) <= DRAG_THRESHOLD) return;
                  if (event.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) return;
                  current.moved = true;
                  suppressClick.current = true;
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                }
                const t = performance.now();
                current.samples = [
                  ...current.samples.filter((sample) => t - sample.t <= 150),
                  { x: event.clientX, t },
                ];
                moveTo(current.start - dx / slotPixels());
              }
            : undefined
        }
        onPointerUp={pannable ? () => endDrag(true) : undefined}
        onPointerCancel={pannable ? () => endDrag(false) : undefined}
        onPointerLeave={
          pannable
            ? (event) => {
                if (event.pointerType === "mouse" && drag.current && !drag.current.moved) {
                  endDrag(false);
                }
              }
            : undefined
        }
        onTouchStart={
          interactive
            ? (event) => {
                if (event.touches.length === 2) {
                  const [a, b] = [event.touches[0], event.touches[1]];
                  if (!a || !b) return;
                  stopMotion();
                  clearTimer();
                  pinch.current = {
                    distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
                    view: currentView(),
                  };
                  drag.current = null;
                  suppressClick.current = true;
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
                zoom(pinch.current.view, 1 + (raw - 1) * 0.6);
              }
            : undefined
        }
        onTouchCancel={
          interactive
            ? () => {
                if (pinch.current) {
                  pinch.current = null;
                  settle();
                }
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
        <svg
          aria-hidden
          width={layout.gutter}
          height={layout.height}
          viewBox={`0 0 ${layout.gutter} ${layout.height}`}
          className="block shrink-0"
        >
          <rect
            y={boardBottom - 4}
            width={layout.gutter}
            height={layout.edge + 4}
            fill={`url(#${uid}-edge)`}
          />
          <rect
            y={boardTop}
            width={layout.gutter}
            height={boardHeight}
            fill={`url(#${uid}-wood)`}
          />
          <rect
            y={boardTop}
            width={layout.gutter}
            height={boardHeight}
            fill={`url(#${uid}-grain)`}
          />
          {STRINGS.map((string) => (
            <text
              key={string}
              data-testid="string-name"
              x={layout.gutter / 2 + 1}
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
        <svg
          ref={svgRef}
          role="img"
          aria-label={label}
          viewBox={`${slotX(view.start)} 0 ${layout.width} ${layout.height}`}
          width={layout.width}
          height={layout.height}
          className={`block min-w-0 ${pannable ? "cursor-grab active:cursor-grabbing" : ""}`}
          style={{ width: layout.width, maxWidth: "100%", height: "auto" }}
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
            <pattern
              id={`${uid}-grain`}
              width="18"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform={`scale(${gap / 26})`}
            >
              <path
                d="M0 4 C 4 2, 8 6, 18 3"
                fill="none"
                stroke="oklch(0.2 0.03 45 / 28%)"
                strokeWidth="0.7"
              />
            </pattern>
          </defs>
          {drawing}
        </svg>
      </div>
      {layout.clipped && (
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Zur Seite wischen, um alle Bünde von {low} bis {high} zu sehen.
        </p>
      )}
    </div>
  );
});

export function FretboardLegend({
  withTarget = true,
  withPlayed = true,
  withScale = true,
  withChord = true,
  scaleOnly = false,
}: {
  /** Scale practice without chords: root and scale tones only. */
  scaleOnly?: boolean;
  withTarget?: boolean;
  withPlayed?: boolean;
  withScale?: boolean;
  withChord?: boolean;
}) {
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
      data-testid="fretboard-legend"
    >
      {(withChord || scaleOnly) && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-primary" />
          Grundton
        </li>
      )}
      {withChord && !scaleOnly && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-tone" />
          Akkordtöne
        </li>
      )}
      {withScale && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-fret-scale" />
          Tonleiterton
        </li>
      )}
      {withPlayed && !scaleOnly && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-played bg-tone" />
          Grifftöne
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
