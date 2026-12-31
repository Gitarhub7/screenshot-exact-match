import { describe, expect, it } from "vitest";
import {
  TAB_PLAYHEAD_X,
  interpolateTabBeat,
  tabFitScale,
  tabLayoutMode,
  tabScrollOffset,
  uiBeatChanged,
} from "@/lib/tab-scroll";

describe("tab layout", () => {
  it("keeps the mobile playhead fixed and offsets the strip from the current beat", () => {
    expect(tabScrollOffset(null, 30)).toBe(0);
    expect(tabScrollOffset(0, 30)).toBe(0);
    expect(tabScrollOffset(4, 30)).toBe(4 * 30 - TAB_PLAYHEAD_X);
  });

  it("fits every bar on desktop and keeps phones continuous", () => {
    expect(tabLayoutMode(false)).toBe("fit");
    expect(tabLayoutMode(true)).toBe("continuous");
    expect(tabLayoutMode(true, true)).toBe("fit");
    expect(tabFitScale(800, 400)).toBe(0.5);
    expect(tabFitScale(400, 800)).toBe(1);
  });

  it("interpolates beat from elapsed time and wraps the loop", () => {
    expect(interpolateTabBeat(0, 500, 120, "4/4", 16)).toBeCloseTo(1);
    expect(interpolateTabBeat(15.5, 500, 120, "4/4", 16)).toBeCloseTo(0.5);
    expect(uiBeatChanged(null, 0)).toBe(true);
    expect(uiBeatChanged(1.01, 1.2)).toBe(false);
    expect(uiBeatChanged(1.2, 1.26)).toBe(true);
  });
});
