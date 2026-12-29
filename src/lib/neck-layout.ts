import { STRING_COUNT } from "@/music/guitar/fretboard";

const MIN_CELL = 34;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface NeckLayout {
  /** Width of the fixed column with the string names. */
  gutter: number;
  /** Width of the drawn neck; larger than the available space when it has to scroll. */
  width: number;
  height: number;
  scrolls: boolean;
  /** Horizontal padding outside the scrolling viewport. */
  scrollPad: number;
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
  /** Left edge of the wooden board. */
  boardLeft: number;
  boardRight: number;
  showNut: boolean;
  stringY: (string: number) => number;
  /** Center of the space in which `fret` is played. */
  fretX: (fret: number) => number;
  /** Position of the wire that closes `fret` (wire 0 is the nut). */
  wireX: (fret: number) => number;
}

/** Pixel layout of frets low..high. Fret 0 gets its own column in front of the nut. */
export function neckLayout(available: number, low: number, high: number): NeckLayout {
  const compact = available < 640;
  const gutter = compact ? 26 : 40;
  const pad = compact ? 6 : 14;
  const gap = Math.round(clamp(available / 27, 38, 48));
  const maxRadius = Math.min(16, gap * 0.33);

  const showNut = low === 0;
  const first = Math.max(1, low);
  const count = Math.max(1, high - first + 1);
  const inner = Math.max(120, available - gutter) - pad * 2;

  const viewport = Math.max(120, available - gutter);
  const slots = count + (showNut ? 1 : 0);
  const scrolls = inner / slots < MIN_CELL;
  // When scrolling, a whole number of equal slots fills the viewport so none is cut at rest.
  const perPage = Math.max(1, Math.floor(inner / MIN_CELL));
  const open = !showNut
    ? 0
    : scrolls
      ? inner / perPage
      : Math.min(inner / slots, maxRadius * 2 + 28);
  const fitted = scrolls ? inner / perPage : (inner - open) / count;
  // A scrolling viewport ends exactly on a fret wire; its padding sits outside.
  const inset = scrolls ? 0 : pad;
  const width = scrolls ? Math.ceil(fitted * slots) : viewport;

  const radius = Math.min(maxRadius, fitted * 0.4);
  const ring = radius + (compact ? 3 : 4);
  const margin = Math.ceil(ring * 1.16 + 4);
  const boardTop = 6;
  const top = boardTop + margin;
  const boardBottom = top + (STRING_COUNT - 1) * gap + margin;
  const edge = compact ? 5 : 7;
  const numberSize = compact ? 12 : 14;
  const numberY = boardBottom + edge + numberSize + 8;
  const boardLeft = inset + open;

  return {
    gutter,
    width,
    height: numberY + 12,
    scrolls,
    scrollPad: scrolls ? pad : 0,
    gap,
    cell: fitted,
    radius,
    ring,
    fontSize: clamp(radius * 0.98, 10, 16),
    numberSize,
    boardTop,
    boardBottom,
    edge,
    numberY,
    boardLeft,
    boardRight: boardLeft + fitted * count,
    showNut,
    stringY: (string) => top + (STRING_COUNT - 1 - string) * gap,
    fretX: (fret) =>
      fret === 0 && showNut
        ? inset + open / 2 - (scrolls ? 0 : 2)
        : boardLeft + (fret - first + 0.5) * fitted,
    wireX: (fret) => boardLeft + (fret - first + 1) * fitted,
  };
}
