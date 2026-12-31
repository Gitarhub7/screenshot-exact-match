/** Fixed playhead on the continuous mobile strip. */
export const TAB_PLAYHEAD_X = 56;

export type TabLayoutMode = "fit" | "continuous";

export function tabBeatX(beat: number, pxPerBeat: number): number {
  return Math.max(0, beat) * pxPerBeat;
}

/** How far the tab strip has moved so the playhead stays put. */
export function tabScrollOffset(
  beat: number | null | undefined,
  pxPerBeat: number,
  playheadX = TAB_PLAYHEAD_X,
): number {
  if (beat === null || beat === undefined || beat < 0) return 0;
  return Math.max(0, tabBeatX(beat, pxPerBeat) - playheadX);
}

/** Desktop and compact previews fit every bar; phones keep a continuous strip. */
export function tabLayoutMode(mobile: boolean, compact = false): TabLayoutMode {
  return compact || !mobile ? "fit" : "continuous";
}

/** Scale so the whole tab sits inside the measured viewport. */
export function tabFitScale(totalWidth: number, viewportWidth: number): number {
  if (totalWidth <= 0 || viewportWidth <= 0) return 1;
  return Math.min(1, viewportWidth / totalWidth);
}

/** Sixteenth-note UI updates are enough for chords and overlays; the tab follows the audio clock. */
export function uiBeatChanged(prev: number | null, next: number | null): boolean {
  if (prev === next) return false;
  if (prev === null || next === null) return true;
  return Math.floor(prev * 4) !== Math.floor(next * 4);
}

export function wrapLoopBeat(beat: number, totalBeats: number): number {
  if (totalBeats <= 0) return beat;
  return ((beat % totalBeats) + totalBeats) % totalBeats;
}

/** Keep a wrapped audio beat continuous so the doubled strip can loop without a jump. */
export function unwrapLoopBeat(
  previousUnwrapped: number,
  wrappedBeat: number,
  totalBeats: number,
): number {
  if (totalBeats <= 0) return wrappedBeat;
  const wrappedPrev = wrapLoopBeat(previousUnwrapped, totalBeats);
  let delta = wrappedBeat - wrappedPrev;
  if (delta < -totalBeats / 2) delta += totalBeats;
  else if (delta > totalBeats / 2) delta -= totalBeats;
  return previousUnwrapped + delta;
}

/** Playhead stays fixed after the lead-in; the strip loops by modulo of one copy. */
export function tabLoopScrollOffset(
  unwrappedBeat: number | null | undefined,
  pxPerBeat: number,
  loopWidth: number,
  playheadX = TAB_PLAYHEAD_X,
): number {
  if (unwrappedBeat === null || unwrappedBeat === undefined || unwrappedBeat < 0) return 0;
  if (loopWidth <= 0) return tabScrollOffset(unwrappedBeat, pxPerBeat, playheadX);
  const travel = tabBeatX(unwrappedBeat, pxPerBeat);
  if (travel <= playheadX) return 0;
  const scrolled = travel - playheadX;
  return ((scrolled % loopWidth) + loopWidth) % loopWidth;
}

export function tabLoopPlayheadX(
  unwrappedBeat: number | null | undefined,
  pxPerBeat: number,
  playheadX = TAB_PLAYHEAD_X,
): number {
  if (unwrappedBeat === null || unwrappedBeat === undefined || unwrappedBeat < 0) return 0;
  return Math.min(playheadX, tabBeatX(unwrappedBeat, pxPerBeat));
}

export function tabStripTransform(layout: TabLayoutMode, offset: number, scale: number): string {
  if (layout === "fit") return `scale(${scale})`;
  return `translate3d(${-offset}px, 0, 0)`;
}
