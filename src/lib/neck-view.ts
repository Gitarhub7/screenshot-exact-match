import { availablePositions } from "@/music/guitar/fretboard";

/** Visible slice of the neck: `span` fret slots starting at fret `start` (0 = open strings). */
export interface NeckView {
  start: number;
  span: number;
}

export const MIN_NECK_SPAN = 3;
/** Every Lage shows the same number of fret slots. */
export const LAGE_SPAN = 6;
/** Slots shown below the fret the Lage is named after, so nearby grips stay in view. */
const LAGE_LEAD = 1;

const slots = (maxFret: number) => maxFret + 1;

export function clampNeckView(view: NeckView, maxFret: number): NeckView {
  const total = slots(maxFret);
  const span = Math.min(total, Math.max(MIN_NECK_SPAN, view.span));
  const start = Math.min(Math.max(0, total - span), Math.max(0, view.start));
  return { start, span };
}

/**
 * Slice for a Lage: one fret below the named fret and four above it.
 * Near either end of the neck the slice shifts inward and keeps its width.
 */
export function viewForLage(position: number | null, maxFret: number): NeckView {
  if (position === null) return { start: 0, span: slots(maxFret) };
  return clampNeckView({ start: position - LAGE_LEAD, span: LAGE_SPAN }, maxFret);
}

export function viewFromWindow(lowFret: number, highFret: number, maxFret: number): NeckView {
  return clampNeckView({ start: lowFret, span: highFret - lowFret + 1 }, maxFret);
}

/** Rounds a view to whole frets for reporting. The drawn view itself stays continuous. */
export function snapNeckView(view: NeckView, maxFret: number): NeckView {
  const clamped = clampNeckView(view, maxFret);
  return clampNeckView(
    { start: Math.round(clamped.start), span: Math.round(clamped.span) },
    maxFret,
  );
}

/** First and last fret shown by a view. */
export function fretRange(view: NeckView): [number, number] {
  const low = Math.round(view.start);
  return [low, low + Math.round(view.span) - 1];
}

export function lageWindow(position: number | null, maxFret: number): [number, number] {
  return fretRange(viewForLage(position, maxFret));
}

export function fretRangeLabel([low, high]: [number, number]): string {
  return `Bund ${low}–${high}`;
}

export function lageOptionLabel(
  position: number | null,
  maxFret: number,
  compact = false,
): string {
  const name = position === null ? "Ganzes Brett" : position === 0 ? "Offen" : `${position}. Bund`;
  return compact ? name : `${name} (${fretRangeLabel(lageWindow(position, maxFret))})`;
}

/** Nearest named Lage for the current window. A nearly complete neck counts as the whole board. */
export function lageFromView(view: NeckView, maxFret: number, allowWhole = true): number | null {
  const clamped = clampNeckView(view, maxFret);
  if (allowWhole && clamped.span >= slots(maxFret) - 0.6) return null;
  const center = clamped.start + clamped.span / 2;
  const positions = availablePositions(maxFret);
  let best = positions[0] ?? 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const position of positions) {
    const candidate = viewForLage(position, maxFret);
    const distance = Math.abs(candidate.start + candidate.span / 2 - center);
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
  const nextSpan = Math.min(slots(maxFret), Math.max(MIN_NECK_SPAN, clamped.span * factor));
  const focus = clamped.start + clamped.span * anchor;
  return clampNeckView({ start: focus - nextSpan * anchor, span: nextSpan }, maxFret);
}

export function panNeckView(view: NeckView, maxFret: number, deltaFrets: number): NeckView {
  const clamped = clampNeckView(view, maxFret);
  return clampNeckView({ start: clamped.start + deltaFrets, span: clamped.span }, maxFret);
}
