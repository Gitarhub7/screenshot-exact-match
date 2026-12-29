import { useQuery } from "@tanstack/react-query";
import { authUserQuery, optionalProfileQuery } from "@/lib/data";
import { readShowSpecialModes } from "@/lib/special-modes";
import { type Naming, resolveNaming } from "@/music/core/theory";
import {
  GUITAR_TYPES,
  type GuitarType,
  clampMaxFret,
  isGuitarType,
} from "@/music/guitar/fretboard";

/**
 * Guitar settings for an exercise. Guests get western guitar, fret 15 and
 * international naming. Signed-in users take guitar type from the profile.
 */
export function useGuitar(
  override?: GuitarType,
  maxFretOverride?: number,
): {
  guitarType: GuitarType;
  maxFret: number;
  naming: Naming;
  profileGuitar: GuitarType;
  signedIn: boolean;
  showSpecialModes: boolean;
} {
  const { data: user } = useQuery(authUserQuery);
  const { data: profile } = useQuery(optionalProfileQuery);
  const profileGuitar: GuitarType = isGuitarType(profile?.guitar_type)
    ? profile.guitar_type
    : "western";
  const guitarType = override ?? profileGuitar;
  const profileMax =
    guitarType === profileGuitar && profile
      ? clampMaxFret(profile.max_fret)
      : GUITAR_TYPES[guitarType].defaultMaxFret;
  const maxFret = maxFretOverride === undefined ? profileMax : clampMaxFret(maxFretOverride);
  const naming: Naming = resolveNaming(profile?.note_naming);
  const showSpecialModes = readShowSpecialModes(profile);
  return { guitarType, maxFret, naming, profileGuitar, signedIn: Boolean(user), showSpecialModes };
}
