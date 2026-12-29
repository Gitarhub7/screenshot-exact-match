import { availablePositions, positionWindow } from "@/music/guitar/fretboard";

export interface NeckView {
  start: number;
  span: number;
}

export const MIN_NECK_SPAN = 3;

export function clampNeckView(view: NeckView, maxFret: number): NeckView {
  const span = Math.min(maxFret, Math.max(MIN_NECK_SPAN, view.span));
  const start = Math.min(Math.max(0, maxFret - span), Math.max(0, view.start));
  return { start, span };
}

export function viewForLage(position: number | null, maxFret: number): NeckView {
  if (position === null) return { start: 0, span: maxFret };
  const [low, high] = positionWindow(position, maxFret);
  return clampNeckView({ start: low, span: Math.max(MIN_NECK_SPAN, high - low + 1) }, maxFret);
}

export function viewFromWindow(lowFret: number, highFret: number, maxFret: number): NeckView {
  return clampNeckView(
    { start: lowFret, span: Math.max(MIN_NECK_SPAN, highFret - lowFret + 1) },
    maxFret,
  );
}

/** Nearest named Lage for the current window. A nearly complete neck counts as the whole board. */
export function lageFromView(view: NeckView, maxFret: number, allowWhole = true): number | null {
  const clamped = clampNeckView(view, maxFret);
  if (allowWhole && clamped.span >= maxFret - 0.6) return null;
  const center = clamped.start + clamped.span / 2;
  const positions = availablePositions(maxFret);
  let best = positions[0] ?? 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const position of positions) {
    const [low, high] = positionWindow(position, maxFret);
    const distance = Math.abs((low + high) / 2 - center);
    if (distance < bestDistance) {
      best = position;
      bestDistance = distance;
    }
  }
  return best;
}

export function zoomNeckView(
  view: NeckView,
  maxFret: number,
  factor: number,
  anchor = 0.5,
): NeckView {
  const clamped = clampNeckView(view, maxFret);
  const nextSpan = clamped.span * factor;
  const focus = clamped.start + clamped.span * anchor;
  return clampNeckView({ start: focus - nextSpan * anchor, span: nextSpan }, maxFret);
}

export function panNeckView(view: NeckView, maxFret: number, deltaFrets: number): NeckView {
  const clamped = clampNeckView(view, maxFret);
  return clampNeckView({ start: clamped.start + deltaFrets, span: clamped.span }, maxFret);
}
