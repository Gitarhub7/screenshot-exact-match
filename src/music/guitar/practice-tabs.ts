/**
 * Chooses the practice tab and the backing tab from realized engine pieces.
 * UI only displays the result; it does not invent notes.
 */
import type { LickContent } from "../core/content";
import type { ChordQuality, Key, ScaleId } from "../core/theory";
import type { Voicing } from "./voicings";
import {
  type PracticeExerciseSpec,
  findingHidesPracticeTab,
  realizeProgressionExerciseTab,
  realizeScaleExampleTab,
} from "./exercise-tab";
import {
  type GuitarSetup,
  type RealizedPiece,
  realizeLick,
  realizeScale,
  realizeVoicingSequence,
} from "./realize";
import { hasFixedMelody } from "../core/builder";

export type PracticeTabRole = "uebung" | "backing";
export type BoardTabRole = "beispiel" | "tab" | "uebung";

export const PRACTICE_TAB_LABELS: Record<PracticeTabRole, string> = {
  uebung: "Übungstab",
  backing: "Backingtab",
};

export const BOARD_TAB_LABELS: Record<BoardTabRole, string> = {
  beispiel: "Beispieltab",
  tab: "Tab",
  uebung: "Übungstab",
};

/** Small Akkorde hint: a triad is often enough. */
export const CHORD_TAB_HINT =
  "Tipp: Ein Dreiklang reicht oft. Bass- oder Oktavton weglassen funktioniert meist sehr gut. Barré Akkorde können als Powerchord mit Terz gespielt werden.";

export interface BoardPracticeTab {
  role: BoardTabRole;
  piece: RealizedPiece;
}

export interface PracticeTabSet {
  uebung: RealizedPiece | null;
  backing: RealizedPiece | null;
}

export function pieceHasFixedNotes(piece: RealizedPiece | null | undefined): boolean {
  return Boolean(piece && piece.notes.length > 0);
}

export function practiceTabRoles(tabs: PracticeTabSet): PracticeTabRole[] {
  const roles: PracticeTabRole[] = [];
  if (pieceHasFixedNotes(tabs.uebung)) roles.push("uebung");
  if (pieceHasFixedNotes(tabs.backing)) roles.push("backing");
  return roles;
}

/** Übungstab wins when practice notes exist; otherwise the backing tab. */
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

function boardTab(role: BoardTabRole, piece: RealizedPiece | null): BoardPracticeTab | null {
  return pieceHasFixedNotes(piece) && piece ? { role, piece } : null;
}

/**
 * Akkordfolge: backing is the progression.
 * Übungstab appears for a running exercise, generated from key, Lage and the rules.
 */
export function progressionPracticeTabs(input: {
  backing: RealizedPiece | null;
  melody: LickContent | null;
  key: Key;
  setup: GuitarSetup;
  exercise?: PracticeExerciseSpec | null;
  wholeNeck?: boolean | undefined;
}): PracticeTabSet {
  const backing = pieceHasFixedNotes(input.backing) ? input.backing : null;
  if (!backing) return { uebung: null, backing: null };
  if (input.exercise) {
    return {
      uebung: safePiece(() =>
        realizeProgressionExerciseTab({
          backing,
          exercise: input.exercise ?? null,
          melody: input.melody,
          setup: input.setup,
          wholeNeck: input.wholeNeck === true,
        }),
      ),
      backing,
    };
  }
  return {
    uebung: melodyPiece(input.melody, input.key, input.setup),
    backing,
  };
}

/** Skala: Beispieltab without an exercise, Übungstab after a choice. Finding hides the tab. */
export function scalePracticeTab(input: {
  key: Key;
  scale: ScaleId;
  setup: GuitarSetup;
  wholeNeck?: boolean | undefined;
  kind?: string | null | undefined;
  melody?: LickContent | null | undefined;
  bars?: number | undefined;
}): BoardPracticeTab | null {
  if (findingHidesPracticeTab(input.kind)) return null;
  const role: BoardTabRole = input.kind ? "uebung" : "beispiel";
  const linked = melodyPiece(input.melody ?? null, input.key, input.setup);
  if (linked) return boardTab(role, linked);
  if (input.kind === "lick" || input.kind === "call_response" || input.kind === "free_improvisation") {
    const example = safePiece(() =>
      realizeScaleExampleTab({
        key: input.key,
        scale: input.scale,
        setup: input.setup,
        wholeNeck: input.wholeNeck === true,
        bars: input.bars ?? 1,
      }),
    );
    if (example) return boardTab(role, example);
  }
  return boardTab(
    role,
    safePiece(() =>
      realizeScale(input.key, input.scale, input.setup, { wholeNeck: input.wholeNeck === true }),
    ),
  );
}

/** Akkorde: every displayed grip in order, one bar each. Finding hides the tab. */
export function chordPracticeTab(input: {
  key: Key;
  quality: ChordQuality;
  voicings: readonly Voicing[];
  setup: GuitarSetup;
  kind?: string | null | undefined;
}): BoardPracticeTab | null {
  if (findingHidesPracticeTab(input.kind)) return null;
  if (input.voicings.length === 0) return null;
  const role: BoardTabRole = input.kind ? "uebung" : "tab";
  return boardTab(
    role,
    safePiece(() =>
      realizeVoicingSequence(input.voicings, input.key.tonic, input.quality, input.key, input.setup, {
        arpeggio: input.kind === "arpeggio",
      }),
    ),
  );
}
