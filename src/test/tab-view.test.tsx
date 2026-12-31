import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TabLegend, TabView } from "@/components/music/TabView";
import { emptyLickContent, applyLastToneTechnique, addNoteFromFret } from "@/music/core/builder";
import { keyFromPc, parseKeyId } from "@/music/core/theory";
import { SEED_PROGRESSIONS } from "@/music/core/seed-templates";
import { realizeLick, realizeProgression } from "@/music/guitar/realize";
import { TAB_PLAYHEAD_X } from "@/lib/tab-scroll";
import { publishPlaybackBeat } from "@/music/audio/clock";

const piece = realizeProgression(SEED_PROGRESSIONS[5]!.content, parseKeyId("Am")!, {
  variant: "basis",
  meter: "4/4",
  barsPerChord: 1,
  maxFret: 15,
  position: 5,
});

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");

function mockViewport(width: number) {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return (this as HTMLElement).dataset["testid"] === "tab-viewport" ? width : 0;
    },
  });
}

function pointer(type: string, clientX: number, pointerType = "mouse") {
  const event = new MouseEvent(type, { bubbles: true, clientX, button: 0, buttons: 1 });
  Object.assign(event, { pointerType, isPrimary: true, pointerId: 1 });
  fireEvent(screen.getByTestId("tab-viewport"), event);
}

afterEach(() => {
  cleanup();
  publishPlaybackBeat(null);
  window.innerWidth = 1024;
  if (originalClientWidth) {
    Object.defineProperty(HTMLElement.prototype, "clientWidth", originalClientWidth);
  }
});

describe("tab view", () => {
  it("fits every bar when the strip is narrower than the viewport", async () => {
    mockViewport(1200);
    render(<TabView piece={piece} naming="international" beat={4} />);
    const tab = screen.getByTestId("tab");
    await waitFor(() => expect(tab).toHaveAttribute("data-layout", "fit"));
    expect(tab.className).toContain("overflow-hidden");
    expect(screen.getByTestId("tab-viewport").className).toContain("overflow-hidden");
    expect(screen.getAllByTestId("tab-bar")).toHaveLength(4);
    expect(screen.getByTestId("tab-playhead")).toBeInTheDocument();
    expect(screen.getByTestId("tab-strip").style.transform).toContain("scale(");
    expect(tab).toHaveAttribute("data-pannable", "false");
  });

  it("lets hand and mouse slide later bars into view like the fretboard", async () => {
    mockViewport(320);
    render(<TabView piece={piece} naming="international" />);
    const tab = screen.getByTestId("tab");
    await waitFor(() => expect(tab).toHaveAttribute("data-pannable", "true"));
    expect(tab).toHaveAttribute("data-layout", "continuous");
    expect(screen.getByTestId("tab-viewport").className).toContain("cursor-grab");
    expect(Number(tab.getAttribute("data-scroll-offset"))).toBe(0);
    pointer("pointerdown", 200);
    pointer("pointermove", 80);
    pointer("pointerup", 80);
    expect(Number(tab.getAttribute("data-scroll-offset"))).toBeGreaterThan(0);
    expect(screen.getByTestId("tab-strip").style.transform).toContain("translate3d(");
    expect(screen.getAllByTestId("tab-bar").length).toBeGreaterThanOrEqual(4);
  });

  it("jumps the playhead back to the start when Play begins", async () => {
    mockViewport(320);
    const view = render(<TabView piece={piece} naming="international" />);
    const tab = screen.getByTestId("tab");
    await waitFor(() => expect(tab).toHaveAttribute("data-pannable", "true"));
    pointer("pointerdown", 200);
    pointer("pointermove", 40);
    pointer("pointerup", 40);
    expect(Number(tab.getAttribute("data-scroll-offset"))).toBeGreaterThan(0);
    view.rerender(<TabView piece={piece} naming="international" beat={0} />);
    await waitFor(() => expect(tab).toHaveAttribute("data-playing", "true"));
    expect(Number(tab.getAttribute("data-scroll-offset"))).toBe(0);
    expect(screen.getByTestId("tab-playhead").style.left).toBe("0px");
  });

  it("keeps a continuous strip and a fixed playhead while a long tab plays", async () => {
    mockViewport(320);
    render(<TabView piece={piece} naming="international" beat={8} />);
    const tab = screen.getByTestId("tab");
    await waitFor(() => expect(tab).toHaveAttribute("data-layout", "continuous"));
    expect(screen.getByTestId("tab-viewport").className).toContain("overflow-hidden");
    expect(Number(tab.getAttribute("data-scroll-offset"))).toBeGreaterThan(0);
    expect(screen.getByTestId("tab-playhead").style.left).toBe(`${TAB_PLAYHEAD_X}px`);
    expect(screen.getByTestId("tab-strip").style.transform).toContain("translate3d(");
    expect(screen.getAllByTestId("tab-bar")).toHaveLength(8);
    expect(screen.getByTestId("tab-strip").querySelector("[data-loop-copy='1']")).toBeTruthy();
    expect(tab).toHaveAttribute("data-pannable", "false");
  });

  it("still fits every bar in a compact builder preview", async () => {
    mockViewport(280);
    render(<TabView piece={piece} naming="international" compact />);
    const tab = screen.getByTestId("tab");
    await waitFor(() => expect(tab).toHaveAttribute("data-layout", "fit"));
    expect(screen.getAllByTestId("tab-bar")).toHaveLength(4);
    expect(tab).toHaveAttribute("data-pannable", "false");
  });

  it("lists only techniques that occur in the tab", () => {
    const key = keyFromPc(9, "minor");
    const plain = realizeLick(emptyLickContent("lick"), key, { maxFret: 15, position: 5 });
    const { rerender } = render(<TabLegend piece={plain} />);
    expect(screen.queryByText(/Zeichen:/)).toBeNull();
    expect(screen.queryByText(/Hammer/)).toBeNull();

    const start = addNoteFromFret(emptyLickContent("lick"), key, { string: 4, fret: 5 }, 0.5);
    const hammered = addNoteFromFret(start, key, { string: 4, fret: 7 }, 0.5, "hammer");
    const held = addNoteFromFret(hammered, key, { string: 4, fret: 8 }, 0.5);
    const withVibrato = applyLastToneTechnique(held, "vibrato");
    const played = realizeLick(withVibrato, key, { maxFret: 15, position: 5 });
    rerender(<TabLegend piece={played} />);
    expect(screen.getByText(/h Hammer/)).toBeInTheDocument();
    expect(screen.getByText(/~ Vibrato/)).toBeInTheDocument();
    expect(screen.queryByText(/Pull/)).toBeNull();
    expect(screen.queryByText(/Tapping/)).toBeNull();
  });
});
