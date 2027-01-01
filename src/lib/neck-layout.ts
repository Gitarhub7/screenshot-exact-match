import { STRING_COUNT } from "@/music/guitar/fretboard";

/** Narrowest fret space that still fits a readable note. */
const MIN_CELL = 34;
/** Fret spaces a Lage-sized board is dimensioned for. */
const BASE_SLOTS = 6;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface NeckLayout {
  /** Width of the fixed column with the string names. */
  gutter: number;
  /** Width of the visible slice of the neck. */
  width: number;
  height: number;
  /** Number of fret slots that fit into `width`. */
  visible: number;
  /** True when fewer slots fit than requested, so the rest is reached by panning. */
  clipped: boolean;
  gap: number;
  cell: number;
  radius: number;
  ring: number;
  fontSize: number;
  numberSize: number;
  boardTop: number;
  boardBottom: number;
  edge: number;
  numberY: number;
  stringY: (string: number) => number;
  /** Position of a continuous slot coordinate; slot `n` runs from n to n + 1. */
  slotX: (slot: number) => number;
  /** Center of the space in which `fret` is played. */
  fretX: (fret: number) => number;
  /** Position of the wire that closes `fret` (wire 0 is the nut). */
  wireX: (fret: number) => number;
}

/**
 * Pixel layout of a neck showing `span` fret slots. A Lage keeps the compact
 * proportions of a real neck; wider views grow into the available space and,
 * once notes would get too small, show a pannable part of it.
 * The homepage hero uses the full width so the wooden neck is the body of the page.
 */
export function neckLayout(
  available: number,
  span: number,
  options?: { hero?: boolean; fit?: boolean },
): NeckLayout {
  const hero = options?.hero === true;
  const fit = options?.fit === true;
  const compact = available < 560;
  const gutter = compact ? 24 : 34;
  const room = Math.max(160, available - gutter);
  const gap = hero ? (compact ? 40 : 48) : compact ? 36 : 38;
  const maxRadius = hero ? (compact ? 17 : 22) : compact ? 14 : 16;

  const preferred = Math.round(gap * 2.63);
  const base = Math.min(room, BASE_SLOTS * preferred);
  // Wider views may use the full width before their fret spaces shrink below this.
  const roomy = Math.round(gap * 1.6);
  const width = hero ? room : Math.min(room, Math.max(base, span * roomy));

  const capacity = Math.max(1, Math.floor(room / MIN_CELL));
  const clipped = !fit && span > capacity + 1e-6;
  const visible = clipped ? capacity : Math.max(1, span);
  const cell = width / visible;

  const radius = Math.min(maxRadius, cell * (hero ? 0.38 : 0.42));
  const ring = radius + (compact ? 3 : 3.5);
  const outer = Math.ceil(ring * 1.16 + 1.5);
  const margin = Math.ceil(radius + 3);
  const top = outer + 1;
  const bottom = top + (STRING_COUNT - 1) * gap;
  const boardTop = top - margin;
  const boardBottom = bottom + margin;
  const edge = compact ? 6 : 8;
  const numberSize = compact ? 12 : 13.5;
  const numberY = boardBottom + edge + numberSize + 5;

  return {
    gutter,
    width,
    height: Math.ceil(numberY + 8),
    visible,
    clipped,
    gap,
    cell,
    radius,
    ring,
    fontSize: clamp(radius, 11, hero ? 20 : 16),
    numberSize,
    boardTop,
    boardBottom,
    edge,
    numberY,
    stringY: (string) => top + (STRING_COUNT - 1 - string) * gap,
    slotX: (slot) => slot * cell,
    fretX: (fret) => (fret + 0.5) * cell,
    wireX: (fret) => (fret + 1) * cell,
  };
}
