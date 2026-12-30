/** Fixed playhead, two bars of lookahead, continuous offset from the current beat. */
export const TAB_LOOKAHEAD_BARS = 2;
export const TAB_PLAYHEAD_X = 56;

export function tabBeatX(beat: number, pxPerBeat: number): number {
  return Math.max(0, beat) * pxPerBeat;
}

/** How far the tab strip has moved so the playhead stays put. */
export function tabScrollOffset(beat: number | null | undefined, pxPerBeat: number, playheadX = TAB_PLAYHEAD_X): number {
  if (beat === null || beat === undefined || beat < 0) return 0;
  return Math.max(0, tabBeatX(beat, pxPerBeat) - playheadX);
}

/** Viewport wide enough for the fixed playhead plus two bars ahead. */
export function tabViewportMinWidth(barWidth: number, playheadX = TAB_PLAYHEAD_X): number {
  return playheadX + TAB_LOOKAHEAD_BARS * barWidth;
}
