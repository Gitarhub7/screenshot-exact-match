import { useQuery } from "@tanstack/react-query";
import { profileQuery } from "@/lib/data";
import type { Naming } from "@/music/core/theory";
import { GUITAR_TYPES, type GuitarType, clampMaxFret, isGuitarType } from "@/music/guitar/fretboard";

/**
 * Guitar settings for an exercise. The guitar type can be overridden per exercise;
 * the profile's own maximum fret applies to the profile's guitar type.
 */
export function useGuitar(override?: GuitarType): {
  guitarType: GuitarType;
  maxFret: number;
  naming: Naming;
  profileGuitar: GuitarType;
} {
  const { data: profile } = useQuery(profileQuery);
  const profileGuitar: GuitarType = isGuitarType(profile?.guitar_type) ? profile.guitar_type : "western";
  const guitarType = override ?? profileGuitar;
  const maxFret =
    guitarType === profileGuitar && profile
      ? clampMaxFret(profile.max_fret)
      : GUITAR_TYPES[guitarType].defaultMaxFret;
  const naming: Naming = profile?.note_naming === "international" ? "international" : "german";
  return { guitarType, maxFret, naming, profileGuitar };
}
