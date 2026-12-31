/**
 * Chooses the practice tab and the backing tab from realized engine pieces.
 * UI only displays the result; it does not invent notes.
 */
import { hasFixedMelody } from "../core/builder";
import type { ChordContent, LickContent } from "../core/content";
import type { ChordQuality, Key, ScaleId } from "../core/theory";
import type { Voicing } from "./voicings";
import {
  type GuitarSetup,
  type RealizedPiece,
  realizeChordContent,
  realizeLick,
  realizeScale,
  realizeTonicBacking,
  realizeVoicingTab,
} from "./realize";

export type PracticeTabRole = "uebung" | "backing";

export const PRACTICE_TAB_LABELS: Record<PracticeTabRole, string> = {
  uebung: "Übungstab",
  backing: "Backingtab",
};

export interface PracticeTabSet {
  uebung: RealizedPiece | null;
  backing: RealizedPiece | null;
}

const FINDING_KINDS = new Set(["strings", "random", "intervals"]);

export function pieceHasFixedNotes(piece: RealizedPiece | null | undefined): boolean {
  return Boolean(piece && piece.notes.length > 0);
}

export function practiceTabRoles(tabs: PracticeTabSet): PracticeTabRole[] {
  const roles: PracticeTabRole[] = [];
  if (pieceHasFixedNotes(tabs.uebung)) roles.push("uebung");
  if (pieceHasFixedNotes(tabs.backing)) roles.push("backing");
  return roles;
}

/** Übungstab wins when fixed notes exist; otherwise the backing tab. */
export function defaultPracticeTabRole(tabs: PracticeTabSet): PracticeTabRole | null {
  return practiceTabRoles(tabs)[0] ?? null;
}

export function shownPracticePiece(
  tabs: PracticeTabSet,
  role: PracticeTabRole | null,
): RealizedPiece | null {
  if (role === "uebung" && pieceHasFixedNotes(tabs.uebung)) return tabs.uebung;
  if (role === "backing" && pieceHasFixedNotes(tabs.backing)) return tabs.backing;
  const fallback = defaultPracticeTabRole(tabs);
  if (fallback === "uebung") return tabs.uebung;
  if (fallback === "backing") return tabs.backing;
  return null;
}

function safePiece(build: () => RealizedPiece | null): RealizedPiece | null {
  try {
    const piece = build();
    return pieceHasFixedNotes(piece) ? piece : null;
  } catch {
    return null;
  }
}

function melodyPiece(
  melody: LickContent | null,
  key: Key,
  setup: GuitarSetup,
): RealizedPiece | null {
  if (!hasFixedMelody(melody) || !melody) return null;
  return safePiece(() => realizeLick(melody, key, setup));
}

/** Akkordfolge: backing is the progression; Übungstab only for a fixed melody. */
export function progressionPracticeTabs(input: {
  backing: RealizedPiece | null;
  melody: LickContent | null;
  key: Key;
  setup: GuitarSetup;
}): PracticeTabSet {
  return {
    uebung: melodyPiece(input.melody, input.key, input.setup),
    backing: pieceHasFixedNotes(input.backing) ? input.backing : null,
  };
}

/** Skala: scale or linked lick as Übungstab, tonic chord as backing. */
export function scalePracticeTabs(input: {
  key: Key;
  scale: ScaleId;
  setup: GuitarSetup;
  wholeNeck?: boolean;
  kind?: string | null;
  melody?: LickContent | null;
}): PracticeTabSet {
  const backing = safePiece(() => realizeTonicBacking(input.key, input.setup));
  if (input.kind && FINDING_KINDS.has(input.kind)) {
    return { uebung: null, backing };
  }
  const linked = melodyPiece(input.melody ?? null, input.key, input.setup);
  if (linked) return { uebung: linked, backing };
  return {
    uebung: safePiece(() =>
      realizeScale(input.key, input.scale, input.setup, { wholeNeck: input.wholeNeck === true }),
    ),
    backing,
  };
}

/** Akkorde: grip or linked chord as Übungstab, the same chord as backing. */
export function chordPracticeTabs(input: {
  key: Key;
  quality: ChordQuality;
  voicing: Voicing | null;
  setup: GuitarSetup;
  kind?: string | null;
  chord?: ChordContent | null;
}): PracticeTabSet {
  const root = input.key.tonic;
  const backing = input.voicing
    ? safePiece(() => realizeVoicingTab(input.voicing!, root, input.quality, input.key, input.setup))
    : null;
  const linked = input.chord
    ? safePiece(() =>
        realizeChordContent(input.chord!, input.key, input.setup, {
          arpeggio: input.kind === "arpeggio",
        }),
      )
    : null;
  if (linked) return { uebung: linked, backing };
  if (!input.voicing) return { uebung: null, backing };
  return {
    uebung: safePiece(() =>
      realizeVoicingTab(input.voicing!, root, input.quality, input.key, input.setup, {
        arpeggio: input.kind === "arpeggio",
      }),
    ),
    backing,
  };
}
