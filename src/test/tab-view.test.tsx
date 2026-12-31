import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TabView } from "@/components/music/TabView";
import { parseKeyId } from "@/music/core/theory";
import { SEED_PROGRESSIONS } from "@/music/core/seed-templates";
import { realizeProgression } from "@/music/guitar/realize";
import { TAB_PLAYHEAD_X } from "@/lib/tab-scroll";
import { publishPlaybackBeat } from "@/music/audio/clock";

const piece = realizeProgression(SEED_PROGRESSIONS[5]!.content, parseKeyId("Am")!, {
  variant: "basis",
  meter: "4/4",
  barsPerChord: 1,
  maxFret: 15,
  position: 5,
});

afterEach(() => {
  cleanup();
  publishPlaybackBeat(null);
  window.innerWidth = 1024;
});

describe("tab view", () => {
  it("fits every bar on a wide screen without a horizontal scrollbar", () => {
    window.innerWidth = 1024;
    render(<TabView piece={piece} naming="international" beat={4} bpm={120} />);
    const tab = screen.getByTestId("tab");
    expect(tab).toHaveAttribute("data-layout", "fit");
    expect(tab.className).toContain("overflow-hidden");
    expect(screen.getByTestId("tab-viewport").className).toContain("overflow-hidden");
    expect(screen.getByTestId("tab-viewport").className).not.toContain("overflow-x-auto");
    expect(screen.getAllByTestId("tab-bar")).toHaveLength(4);
    expect(screen.getByTestId("tab-playhead")).toBeInTheDocument();
    expect(screen.getByTestId("tab-strip").style.transform).toContain("scale(");
  });

  it("keeps a continuous strip and a fixed playhead on a phone", async () => {
    window.innerWidth = 390;
    render(<TabView piece={piece} naming="international" beat={8} bpm={120} />);
    const tab = screen.getByTestId("tab");
    await waitFor(() => expect(tab).toHaveAttribute("data-layout", "continuous"));
    expect(screen.getByTestId("tab-viewport").className).toContain("overflow-hidden");
    expect(Number(tab.getAttribute("data-scroll-offset"))).toBeGreaterThan(0);
    expect(screen.getByTestId("tab-playhead").style.left).toBe(`${TAB_PLAYHEAD_X}px`);
    expect(screen.getByTestId("tab-strip").style.transform).toContain("translate3d(");
    expect(screen.getAllByTestId("tab-bar")).toHaveLength(8);
    expect(screen.getByTestId("tab-strip").querySelector("[data-loop-copy='1']")).toBeTruthy();
  });
});
