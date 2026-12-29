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

export function readLoopSettings(ownerId: string): LoopSettings {
  if (typeof localStorage === "undefined") return { ...DEFAULT_LOOP_SETTINGS };
  try {
    const raw = localStorage.getItem(storageKey(ownerId));
    const parsed = raw ? (JSON.parse(raw) as Partial<LoopSettings>) : {};
    return {
      barsPerChord: parsed.barsPerChord === 2 ? 2 : 1,
      countInBars: parsed.countInBars === 0 || parsed.countInBars === 2 ? parsed.countInBars : 1,
      beat: parsed.beat === true,
      chords: parsed.chords !== false,
    };
  } catch {
    return { ...DEFAULT_LOOP_SETTINGS };
  }
}

export function writeLoopSettings(ownerId: string, settings: LoopSettings): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(storageKey(ownerId), JSON.stringify(settings));
}
