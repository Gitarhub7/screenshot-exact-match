/** Latest audio-clock beat. Negative during count-in, null when idle. */
let playbackBeat: number | null = null;

export function publishPlaybackBeat(beat: number | null): void {
  playbackBeat = beat;
}

export function readPlaybackBeat(): number | null {
  return playbackBeat;
}
