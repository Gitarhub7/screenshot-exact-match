import { describe, expect, it } from "vitest";
import {
  TAB_LOOKAHEAD_BARS,
  TAB_PLAYHEAD_X,
  tabScrollOffset,
  tabViewportMinWidth,
} from "@/lib/tab-scroll";

describe("tab scroll", () => {
  it("keeps the playhead fixed and leaves two bars of lookahead", () => {
    expect(TAB_LOOKAHEAD_BARS).toBe(2);
    expect(tabScrollOffset(null, 30)).toBe(0);
    expect(tabScrollOffset(0, 30)).toBe(0);
    expect(tabScrollOffset(4, 30)).toBe(4 * 30 - TAB_PLAYHEAD_X);
    expect(tabViewportMinWidth(120)).toBe(TAB_PLAYHEAD_X + 2 * 120);
  });
});
