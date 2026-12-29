export interface LoopSettings {
  barsPerChord: number;
  countInBars: number;
  beat: boolean;
  chords: boolean;
}

export const DEFAULT_LOOP_SETTINGS: LoopSettings = {
  barsPerChord: 1,
  countInBars: 1,
  beat: false,
  chords: true,
};

const STORAGE_KEY = "gitarhub.loopSettings";

function storageKey(ownerId: string): string {
  return `${STORAGE_KEY}.${ownerId}`;
}

export function loopOwnerId(userId: string | undefined): string {
  return userId ?? "guest";
}

export function normalizeLoopSettings(
  value: Partial<LoopSettings> | null | undefined,
): LoopSettings {
  return {
    barsPerChord: value?.barsPerChord === 2 ? 2 : 1,
    countInBars: value?.countInBars === 0 || value?.countInBars === 2 ? value.countInBars : 1,
    beat: value?.beat === true,
    chords: value?.chords !== false,
  };
}

export function loopSettingsFromProfile(profile: {
  loop_bars_per_chord: number;
  loop_count_in_bars: number;
  loop_beat: boolean;
  loop_chords: boolean;
}): LoopSettings {
  return normalizeLoopSettings({
    barsPerChord: profile.loop_bars_per_chord,
    countInBars: profile.loop_count_in_bars,
    beat: profile.loop_beat,
    chords: profile.loop_chords,
  });
}

export function loopSettingsPatch(settings: LoopSettings): {
  loop_bars_per_chord: number;
  loop_count_in_bars: number;
  loop_beat: boolean;
  loop_chords: boolean;
} {
  const normalized = normalizeLoopSettings(settings);
  return {
    loop_bars_per_chord: normalized.barsPerChord,
    loop_count_in_bars: normalized.countInBars,
    loop_beat: normalized.beat,
    loop_chords: normalized.chords,
  };
}

export function sameLoopSettings(left: LoopSettings, right: LoopSettings): boolean {
  return (
    left.barsPerChord === right.barsPerChord &&
    left.countInBars === right.countInBars &&
    left.beat === right.beat &&
    left.chords === right.chords
  );
}

export function readLoopSettings(ownerId: string): LoopSettings {
  if (typeof localStorage === "undefined") return { ...DEFAULT_LOOP_SETTINGS };
  try {
    const raw = localStorage.getItem(storageKey(ownerId));
    const parsed = raw ? (JSON.parse(raw) as Partial<LoopSettings>) : {};
    return normalizeLoopSettings(parsed);
  } catch {
    return { ...DEFAULT_LOOP_SETTINGS };
  }
}

export function hasStoredLoopSettings(ownerId: string): boolean {
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(storageKey(ownerId)) !== null;
}

export function writeLoopSettings(ownerId: string, settings: LoopSettings): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(storageKey(ownerId), JSON.stringify(normalizeLoopSettings(settings)));
}
