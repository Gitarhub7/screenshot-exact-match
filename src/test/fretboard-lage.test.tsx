import { Suspense, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Fretboard } from "@/components/music/Fretboard";
import { Workspace } from "@/components/music/Workspace";
import { bundledExercises } from "@/lib/bundled-exercises";
import { bundledTemplates } from "@/lib/bundled-templates";
import { releaseVelocity, wheelPan } from "@/lib/neck-gesture";
import { neckLayout } from "@/lib/neck-layout";
import { LAGE_SPAN, lageFromView, lageOptionLabel, lageWindow, viewForLage } from "@/lib/neck-view";
import type { WorkspaceSearch } from "@/lib/workspace-search";
import {
  MAX_MAX_FRET,
  MIN_MAX_FRET,
  availablePositions,
  pitchAt,
  positionWindow,
} from "@/music/guitar/fretboard";
import type { FretMarker } from "@/music/guitar/tab";

vi.mock("@/lib/data", () => ({
  authUserQuery: { queryKey: ["auth-user"], queryFn: async () => null },
  optionalProfileQuery: { queryKey: ["profile", "optional"], queryFn: async () => null },
  templatesQuery: { queryKey: ["templates"], queryFn: async () => [] },
  exercisesQuery: { queryKey: ["exercises"], queryFn: async () => [] },
  bumpSkillStat: async () => {},
  profileLoopSettings: () => ({}),
  errorMessage: (error: unknown) => String(error),
}));
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => async () => {},
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const MAX_FRETS = Array.from(
  { length: MAX_MAX_FRET - MIN_MAX_FRET + 1 },
  (_, index) => MIN_MAX_FRET + index,
);

const markers: FretMarker[] = Array.from({ length: 6 }, (_, string) =>
  Array.from({ length: 16 }, (_, fret) => ({
    string,
    fret,
    midi: pitchAt(string, fret),
    label: "A",
    kind: "scale" as const,
    played: false,
    target: false,
  })),
).flat();

function board(lage: number | null, extra: Partial<Parameters<typeof Fretboard>[0]> = {}) {
  const maxFret = extra.maxFret ?? 15;
  const [lowFret, highFret] = lageWindow(lage, maxFret);
  return (
    <Fretboard
      markers={markers}
      lowFret={lowFret}
      highFret={highFret}
      maxFret={maxFret}
      naming="international"
      label="Griffbrett"
      interactive
      allowWholeLage
      resetKey={0}
      {...extra}
    />
  );
}

const stage = () => screen.getByTestId("fretboard");
const shown = () => [Number(stage().dataset["lowFret"]), Number(stage().dataset["highFret"])];
const numbers = () => screen.getAllByTestId("fret-number").map((node) => Number(node.textContent));
const range = (low: number, high: number) =>
  Array.from({ length: high - low + 1 }, (_, index) => low + index);

const viewStart = () => Number(stage().dataset["viewStart"]);
const viewBoxX = () => Number(screen.getByRole("img").getAttribute("viewBox")?.split(" ")[0]);

function pointer(type: string, clientX: number, pointerType = "mouse") {
  // jsdom has no PointerEvent, so mouse events carry the pointer fields.
  const event = new MouseEvent(type, { bubbles: true, clientX, button: 0, buttons: 1 });
  Object.assign(event, { pointerType, isPrimary: true, pointerId: 1 });
  fireEvent(stage().firstElementChild as Element, event);
}

function dragBy(frets: number) {
  const dx = -(frets * neckLayout(960, LAGE_SPAN).cell);
  pointer("pointerdown", 2000);
  pointer("pointermove", 2000 + dx);
  pointer("pointerup", 2000 + dx);
}

function wheel(init: WheelEventInit) {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
  fireEvent(stage(), event);
  return event.defaultPrevented;
}

describe("Lage windows", () => {
  it("uses one width, stays inside the neck and covers the musical position", () => {
    for (const maxFret of MAX_FRETS) {
      expect(lageWindow(null, maxFret)).toEqual([0, maxFret]);
      for (const position of availablePositions(maxFret)) {
        const [low, high] = lageWindow(position, maxFret);
        const [musicLow, musicHigh] = positionWindow(position, maxFret);
        expect(high - low + 1).toBe(LAGE_SPAN);
        expect(low).toBeGreaterThanOrEqual(0);
        expect(high).toBeLessThanOrEqual(maxFret);
        expect(low).toBeLessThanOrEqual(musicLow);
        expect(high).toBeGreaterThanOrEqual(Math.max(musicHigh, Math.min(maxFret, position + 4)));
        expect(lageFromView(viewForLage(position, maxFret), maxFret)).toBe(position);
      }
    }
    expect(lageWindow(12, 15)[1]).toBe(15);
    expect(lageOptionLabel(null, 15)).toBe("Ganzes Brett (Bund 0–15)");
    expect(lageOptionLabel(null, 15, true)).toBe("Ganzes Brett");
    expect(lageOptionLabel(5, 15, true)).toBe("5. Bund");
  });

  it("keeps every marker inside its fret space and inside the drawing", () => {
    for (const width of [300, 360, 700, 1000, 1330]) {
      for (const lage of [null, ...availablePositions(15)]) {
        const [low, high] = lageWindow(lage, 15);
        const layout = neckLayout(width, high - low + 1);
        expect(layout.gutter + layout.width).toBeLessThanOrEqual(width);
        if (lage !== null) expect(layout.clipped).toBe(false);
        const fitted = neckLayout(width, high - low + 1, { fit: true });
        expect(fitted.clipped).toBe(false);
        expect(fitted.visible).toBe(high - low + 1);
        expect(fitted.gutter + fitted.width).toBeLessThanOrEqual(width);
        expect(layout.fontSize).toBeGreaterThanOrEqual(11);
        const outer = layout.ring * 1.16;
        expect(layout.stringY(5) - outer).toBeGreaterThanOrEqual(0);
        expect(layout.stringY(0) + outer).toBeLessThanOrEqual(layout.height);
        expect(layout.stringY(5) - layout.radius).toBeGreaterThanOrEqual(layout.boardTop);
        expect(layout.stringY(0) + layout.radius).toBeLessThanOrEqual(layout.boardBottom);
        for (const fret of range(low, high)) {
          expect(layout.fretX(fret) + layout.radius).toBeLessThan(layout.wireX(fret) - 1.5);
          expect(layout.fretX(fret) - layout.radius).toBeGreaterThan(layout.slotX(fret));
        }
      }
    }
  });
});

describe("Fretboard follows the Lage without remounting", () => {
  it("moves even when the new Lage arrives after the reset signal", () => {
    const { rerender } = render(board(0));
    const node = stage();
    const steps: (number | null)[] = [12, null, 0, 7];
    let previous: number | null = 0;
    steps.forEach((lage, index) => {
      rerender(board(previous, { resetKey: index + 1 }));
      rerender(board(lage, { resetKey: index + 1 }));
      expect(numbers()).toEqual(range(...lageWindow(lage, 15)));
      previous = lage;
    });
    expect(stage()).toBe(node);
  });

  it("follows a Lage change that comes without a reset signal", () => {
    const { rerender } = render(board(0));
    rerender(board(12));
    expect(numbers()).toEqual(range(...lageWindow(12, 15)));
    expect(
      screen.getAllByTestId("fret-marker").some((m) => m.getAttribute("data-fret") === "15"),
    ).toBe(true);
  });

  it("keeps a hand-panned view until the Lage is changed from outside", () => {
    const onLageChange = vi.fn();
    const { rerender } = render(board(5, { onLageChange }));
    dragBy(3);
    expect(shown()).toEqual([7, 12]);
    expect(onLageChange).toHaveBeenCalledWith(7);

    rerender(board(7, { onLageChange }));
    expect(shown()).toEqual([7, 12]);

    rerender(board(null, { onLageChange }));
    expect(shown()).toEqual([0, 15]);
  });

  it("drops a hand-panned view when the highest fret changes", () => {
    const onLageChange = vi.fn();
    const { rerender } = render(board(5, { onLageChange }));
    dragBy(1);
    expect(shown()).toEqual([5, 10]);
    rerender(board(5, { onLageChange, maxFret: 12 }));
    expect(shown()).toEqual(lageWindow(5, 12));
  });

  it("names the strings from high to low", () => {
    const { rerender } = render(board(0));
    const names = () =>
      screen
        .getAllByTestId("string-name")
        .sort((a, b) => Number(a.getAttribute("y")) - Number(b.getAttribute("y")))
        .map((node) => node.textContent)
        .join("");
    expect(names()).toBe("eBGDAE");
    rerender(board(0, { naming: "german" }));
    expect(names()).toBe("eHGDAE");
  });
});

describe("fluid fretboard gestures", () => {
  const { cell } = neckLayout(960, LAGE_SPAN);

  it("follows a drag between frets and rests where it was released", () => {
    render(board(5));
    pointer("pointerdown", 500);
    pointer("pointermove", 500 - cell * 0.3);
    expect(viewStart()).toBeCloseTo(4.3, 2);
    expect(viewBoxX()).toBeCloseTo(4.3 * cell, 1);
    expect(numbers()).toEqual(range(4, 10));
    pointer("pointermove", 500 - cell * 0.4);
    pointer("pointerup", 500 - cell * 0.4);
    expect(viewStart()).toBeCloseTo(4.4, 2);
  });

  it("glides on after a quick touch swipe and stops between frets", () => {
    let now = 1000;
    let queue: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      queue.push(callback);
      return queue.length;
    });
    const tick = () => {
      now += 16;
      const due = queue;
      queue = [];
      act(() => due.forEach((callback) => callback(now)));
    };
    const onLageChange = vi.fn();
    render(board(3, { onLageChange }));
    pointer("pointerdown", 600, "touch");
    for (let i = 1; i <= 5; i++) {
      now += 16;
      pointer("pointermove", 600 - i * 13, "touch");
    }
    pointer("pointerup", 535, "touch");
    const released = viewStart();
    tick();
    const first = viewStart();
    tick();
    expect(first).toBeGreaterThan(released);
    expect(viewStart() - first).toBeLessThan(first - released);
    for (let i = 0; i < 200 && queue.length; i++) tick();
    expect(queue).toHaveLength(0);
    expect(viewStart()).toBeGreaterThan(released + 1);
    expect(Number.isInteger(viewStart())).toBe(false);
    expect(onLageChange).toHaveBeenCalledTimes(1);
  });

  it("pans with horizontal trackpad scrolling and leaves vertical scrolling alone", () => {
    render(board(5));
    expect(wheel({ deltaY: 40 })).toBe(false);
    expect(wheel({ deltaX: 3, deltaY: 20 })).toBe(false);
    expect(viewStart()).toBe(4);
    for (let i = 0; i < 5; i++) expect(wheel({ deltaX: 2, deltaY: 0 })).toBe(true);
    expect(viewBoxX()).toBeCloseTo(4 * cell + 10, 1);
    expect(wheel({ deltaY: 10, shiftKey: true })).toBe(true);
    expect(viewBoxX()).toBeCloseTo(4 * cell + 20, 1);
  });

  it("classifies wheel input", () => {
    const input = { deltaX: 0, deltaY: 0, deltaMode: 0, shiftKey: false };
    expect(wheelPan({ ...input, deltaX: 10, deltaY: 4 }).pan).toBe(10);
    expect(wheelPan({ ...input, deltaX: 10, deltaY: 10 }).pan).toBeNull();
    expect(wheelPan({ ...input, deltaY: -12, shiftKey: true }).pan).toBe(-12);
    expect(wheelPan({ ...input, deltaX: 12, shiftKey: true }).pan).toBe(12);
    expect(wheelPan({ ...input, deltaY: 3, deltaMode: 1 }).pan).toBeNull();
  });

  it("adds no glide when the finger rested before release", () => {
    const samples = [
      { x: 0, t: 0 },
      { x: 50, t: 50 },
    ];
    expect(releaseVelocity(samples, 55)).toBe(1);
    expect(releaseVelocity(samples, 200)).toBe(0);
  });
});

describe("practice page Lage dropdown", () => {
  it("updates the main fretboard on every change without a reload", () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["templates"], bundledTemplates());
    client.setQueryData(["exercises"], bundledExercises());
    client.setQueryData(["auth-user"], null);
    const queue: (() => void)[] = [];

    function Host() {
      const [search, setSearch] = useState<WorkspaceSearch>({ f: 15, p: 0 });
      // The router applies search changes after the click handler has rendered.
      return (
        <Workspace
          search={search}
          onSearch={(patch) => queue.push(() => setSearch((prev) => ({ ...prev, ...patch })))}
        />
      );
    }

    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={null}>
          <Host />
        </Suspense>
      </QueryClientProvider>,
    );
    const controls = within(screen.getByRole("group", { name: "Einstellungen" }));
    const choose = (name: string, value: number) => {
      fireEvent.change(controls.getByRole("combobox", { name }), { target: { value } });
      act(() => queue.splice(0).forEach((apply) => apply()));
    };
    const node = stage();

    expect(shown()).toEqual(lageWindow(0, 15));
    for (const lage of [12, null, 0, 9]) {
      choose("Lage", lage ?? -1);
      expect(shown()).toEqual(lageWindow(lage, 15));
      expect(numbers()).toEqual(range(...lageWindow(lage, 15)));
    }
    choose("Lage", -1);
    expect(shown()).toEqual([0, 15]);
    expect(stage()).toBe(node);

    const legend = screen.getByTestId("fretboard-legend");
    expect(legend).toHaveClass("flex", "flex-wrap");
    expect(legend).not.toHaveClass("flex-col");
    const played = screen.getByRole("button", { name: /^Grifftöne/ });
    expect(played).toHaveTextContent("Grifftöne");
    expect(played).toHaveAttribute("aria-pressed", "false");
    expect(played.querySelector("svg")).toBeNull();
    fireEvent.click(played);
    expect(played).toHaveAttribute("aria-pressed", "true");
    expect(played.querySelector("svg")).toBeNull();
    fireEvent.click(played);
    expect(played).toHaveAttribute("aria-pressed", "false");
  }, 20000);

  it("keeps variant and loop controls in one row without the bar indicator", () => {
    vi.stubGlobal("AudioContext", class {});
    try {
      const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
      client.setQueryData(["templates"], bundledTemplates());
      client.setQueryData(["exercises"], bundledExercises());
      client.setQueryData(["auth-user"], null);
      const onSearch = vi.fn();
      render(
        <QueryClientProvider client={client}>
          <Suspense fallback={null}>
            <Workspace search={{}} onSearch={onSearch} />
          </Suspense>
        </QueryClientProvider>,
      );
      const row = screen.getByRole("group", { name: "Einstellungen" });
      expect(row).toHaveClass("flex", "flex-wrap");
      const bar = within(row);
      expect(bar.queryByText("Takt")).toBeNull();
      for (const name of ["Wähle eine Akkordfolge", "Tonart", "Lage"]) {
        expect(bar.getByRole("combobox", { name })).toHaveClass("w-max", "max-w-full");
      }
      expect(bar.queryByRole("combobox", { name: "Taktart" })).toBeNull();
      expect(bar.queryByRole("combobox", { name: "Variante" })).toBeNull();
      expect(screen.queryByRole("combobox", { name: "Anzeige" })).toBeNull();
      expect(screen.queryByText(/Jede Lage zeigt/)).toBeNull();
      expect(row.compareDocumentPosition(stage()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

      const variants = screen.getByRole("group", { name: "Variante" });
      expect(
        stage().compareDocumentPosition(variants) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      fireEvent.click(within(variants).getByRole("button", { name: "Aufgepeppt" }));
      expect(onSearch).toHaveBeenCalledWith({ v: "aufgepeppt", p: undefined });
      const player = within(screen.getByTestId("practice-player"));
      expect(player.getByRole("button", { name: "Loop starten" })).toBeEnabled();
      fireEvent.click(player.getByRole("button", { name: "Tempo erhöhen" }));
      expect(player.getByTestId("bpm")).toHaveTextContent("95");
      const meter = player.getByRole("combobox", { name: "Taktart" });
      fireEvent.change(meter, { target: { value: "3/4" } });
      expect(meter).toHaveValue("3/4");
      expect(player.queryByRole("button", { name: "Metronom" })).toBeNull();
      expect(player.queryByRole("button", { name: "Beat" })).toBeNull();
      expect(player.queryByRole("button", { name: "Akkorde" })).toBeNull();
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  }, 20000);
});
