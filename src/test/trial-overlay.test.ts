import { describe, expect, it } from "vitest";

import {
  trialOverlayPosition,
  trialOverlayStepIndex,
  trialOverlaySteps,
} from "@/lib/trial-overlay";
import { startTrialOverlaySteps, startTrialExercises } from "@/lib/start-exercises";
import { bundledExercises } from "@/lib/bundled-exercises";
import { rankExercises } from "@/lib/exercises";

describe("trial overlay sequencing", () => {
  it("keeps two or three short steps", () => {
    expect(trialOverlaySteps([" Eins. ", "", "Zwei.", "Drei.", "Vier."])).toEqual([
      "Eins.",
      "Zwei.",
      "Drei.",
    ]);
  });

  it("shows the first sentence during count-in and then the next ones", () => {
    expect(trialOverlayStepIndex(4, null, 16, 3)).toBe(0);
    expect(trialOverlayStepIndex(null, 0, 16, 3)).toBe(0);
    expect(trialOverlayStepIndex(null, 6, 16, 3)).toBe(1);
    expect(trialOverlayStepIndex(null, 12, 16, 3)).toBe(2);
  });

  it("alternates the overlay corner with each sentence", () => {
    expect(trialOverlayPosition(0)).toBe("nw");
    expect(trialOverlayPosition(1)).toBe("se");
    expect(trialOverlayPosition(2)).toBe("ne");
  });

  it("gives each guest trial three short overlay sentences", () => {
    const trials = startTrialExercises(rankExercises(bundledExercises()));
    expect(trials).toHaveLength(3);
    for (const trial of trials) {
      const steps = startTrialOverlaySteps(trial);
      expect(steps).toHaveLength(3);
      for (const step of steps) {
        expect(step.length).toBeLessThanOrEqual(32);
        expect(step.endsWith(".")).toBe(true);
      }
    }
  });
});
