import { describe, expect, it } from "vitest";
import {
  TAB_PLAYHEAD_X,
  clampTabOffset,
  tabFitScale,
  tabLayoutMode,
  tabLoopPlayheadX,
  tabLoopScrollOffset,
  tabMaxOffset,
  tabScrollOffset,
  tabStripTransform,
  uiBeatChanged,
  unwrapLoopBeat,
} from "@/lib/tab-scroll";

describe("tab layout", () => {
  it("keeps the mobile playhead fixed and offsets the strip from the current beat", () => {
    expect(tabScrollOffset(null, 30)).toBe(0);
    expect(tabScrollOffset(0, 30)).toBe(0);
    expect(tabScrollOffset(4, 30)).toBe(4 * 30 - TAB_PLAYHEAD_X);
  });

  it("fits compact previews and short tabs, and keeps overflowing tabs continuous", () => {
    expect(tabLayoutMode(true, 800, 400)).toBe("fit");
    expect(tabLayoutMode(false, 400, 800)).toBe("fit");
    expect(tabLayoutMode(false, 800, 400)).toBe("continuous");
    expect(tabLayoutMode(false, 800, 0)).toBe("continuous");
    expect(tabFitScale(800, 400)).toBe(0.5);
    expect(tabFitScale(400, 800)).toBe(1);
    expect(tabMaxOffset(800, 400)).toBe(400);
    expect(clampTabOffset(-20, 800, 400)).toBe(0);
    expect(clampTabOffset(900, 800, 400)).toBe(400);
  });

  it("unwraps the loop and scrolls the doubled strip by modulo", () => {
    expect(unwrapLoopBeat(15.5, 0.5, 16)).toBeCloseTo(16.5);
    expect(tabLoopPlayheadX(0, 30)).toBe(0);
    expect(tabLoopPlayheadX(16.5, 30)).toBe(TAB_PLAYHEAD_X);
    const loopWidth = 16 * 30;
    expect(tabLoopScrollOffset(4, 30, loopWidth)).toBe(4 * 30 - TAB_PLAYHEAD_X);
    expect(tabLoopScrollOffset(16.5, 30, loopWidth)).toBeCloseTo(
      (16.5 * 30 - TAB_PLAYHEAD_X) % loopWidth,
    );
    expect(tabStripTransform("continuous", 12, 1)).toBe("translate3d(-12px, 0, 0)");
    expect(uiBeatChanged(null, 0)).toBe(true);
    expect(uiBeatChanged(1.01, 1.2)).toBe(false);
    expect(uiBeatChanged(1.2, 1.26)).toBe(true);
  });
});
