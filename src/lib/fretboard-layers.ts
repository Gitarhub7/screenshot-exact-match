import type { FretMarker } from "@/music/guitar/tab";

export interface FretboardLayers {
  root: boolean;
  tone: boolean;
  scale: boolean;
  target: boolean;
  played: boolean;
}

export const DEFAULT_FRETBOARD_LAYERS: FretboardLayers = {
  root: true,
  tone: true,
  scale: true,
  target: true,
  played: false,
};

/** Scale is the base; chord tone covers roots too; root color paints last. */
export function filterFretMarkers(markers: FretMarker[], layers: FretboardLayers): FretMarker[] {
  return markers.flatMap((marker) => {
    const inScale = marker.inScale ?? marker.kind === "scale";
    const chordTone = marker.kind === "root" || marker.kind === "tone";
    const kind =
      layers.root && marker.kind === "root"
        ? "root"
        : layers.tone && chordTone
          ? "tone"
          : layers.scale && inScale
            ? "scale"
            : null;
    const target = layers.target && marker.target;
    const played = layers.played && marker.played;
    if (!kind && !target && !played) return [];
    return [{ ...marker, kind: kind ?? marker.kind, target, played }];
  });
}
