import { type Meter, secondsPerBeat } from "@/music/core/progression";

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

/** Sixteenth-note UI updates are enough for chords and overlays; the tab interpolates. */
export function uiBeatChanged(prev: number | null, next: number | null): boolean {
  if (prev === next) return false;
  if (prev === null || next === null) return true;
  return Math.floor(prev * 4) !== Math.floor(next * 4);
}

/** Advance a sampled beat with wall-clock time so dropped frames stay in sync. */
export function interpolateTabBeat(
  sampleBeat: number,
  elapsedMs: number,
  bpm: number,
  meter: Meter,
  totalBeats: number,
): number {
  if (sampleBeat < 0) return sampleBeat;
  const spb = secondsPerBeat(bpm, meter);
  if (spb <= 0) return sampleBeat;
  let next = sampleBeat + Math.max(0, elapsedMs) / 1000 / spb;
  if (totalBeats > 0) next = ((next % totalBeats) + totalBeats) % totalBeats;
  return next;
}
