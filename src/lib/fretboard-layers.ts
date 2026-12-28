import type { FretMarker } from "@/music/guitar/tab";

export interface FretboardLayers {
  scale: boolean;
  chord: boolean;
  target: boolean;
  played: boolean;
}

export const DEFAULT_FRETBOARD_LAYERS: FretboardLayers = {
  scale: true,
  chord: true,
  target: true,
  played: false,
};

/** Keep each fretboard layer independently visible without inventing new notes. */
export function filterFretMarkers(markers: FretMarker[], layers: FretboardLayers): FretMarker[] {
  const visible: FretMarker[] = [];
  for (const marker of markers) {
    const chordTone = marker.kind === "root" || marker.kind === "tone";
    const showChord = layers.chord && chordTone;
    const showScale = layers.scale && (marker.kind === "scale" || (!layers.chord && chordTone));
    const showTarget = layers.target && marker.target;
    const showPlayed = layers.played && marker.played;
    if (!showChord && !showScale && !showTarget && !showPlayed) continue;
    visible.push({
      ...marker,
      kind: showChord ? marker.kind : showScale ? "scale" : marker.kind,
      played: showPlayed,
      target: showTarget,
    });
  }
  return visible;
}
