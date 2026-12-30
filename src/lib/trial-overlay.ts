/** Guest homepage overlay: one short sentence at a time, in a fixed corner. */

export const TRIAL_OVERLAY_POSITIONS = ["nw", "se", "ne"] as const;

export type TrialOverlayPosition = (typeof TRIAL_OVERLAY_POSITIONS)[number];

/** Keep two or three short steps; drop empty lines. */
export function trialOverlaySteps(steps: readonly string[]): string[] {
  return steps.map((step) => step.trim()).filter(Boolean).slice(0, 3);
}

/**
 * Count-in shows the first sentence. During the first pass the sentences
 * follow each other across the loop.
 */
export function trialOverlayStepIndex(
  count: number | null,
  beat: number | null,
  totalBeats: number,
  stepCount: number,
): number {
  const last = Math.max(0, Math.min(2, stepCount - 1));
  if (last === 0 || count !== null || beat === null || totalBeats <= 0) return 0;
  const progress = Math.min(0.999, Math.max(0, beat / totalBeats));
  return Math.min(last, Math.floor(progress * (last + 1)));
}

export function trialOverlayPosition(stepIndex: number): TrialOverlayPosition {
  return TRIAL_OVERLAY_POSITIONS[stepIndex % TRIAL_OVERLAY_POSITIONS.length] ?? "nw";
}
