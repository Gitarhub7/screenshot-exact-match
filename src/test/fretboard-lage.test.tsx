import { Suspense, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Fretboard } from "@/components/music/Fretboard";
import { Workspace } from "@/components/music/Workspace";
import { bundledExercises } from "@/lib/bundled-exercises";
import { bundledTemplates } from "@/lib/bundled-templates";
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

afterEach(cleanup);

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

function dragBy(frets: number) {
  const [low, high] = shown() as [number, number];
  const dx = -((frets * neckLayout(960, low, high).cell) / 0.8);
  // jsdom has no PointerEvent, so mouse events carry the pointer fields.
  const fire = (type: string, clientX: number) => {
    const event = new MouseEvent(type, { bubbles: true, clientX, button: 0, buttons: 1 });
    Object.assign(event, { pointerType: "mouse", isPrimary: true, pointerId: 1 });
    fireEvent(stage(), event);
  };
  fire("pointerdown", 2000);
  fire("pointermove", 2000 + dx);
  fire("pointerup", 2000 + dx);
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
  });

  it("keeps every marker inside its fret space and inside the drawing", () => {
    for (const width of [300, 360, 700, 1000, 1330]) {
      for (const lage of [null, ...availablePositions(15)]) {
        const [low, high] = lageWindow(lage, 15);
        const layout = neckLayout(width, low, high);
        const outer = layout.ring * 1.16;
        expect(layout.stringY(5) - outer).toBeGreaterThanOrEqual(layout.boardTop);
        expect(layout.stringY(0) + outer).toBeLessThanOrEqual(layout.boardBottom);
        expect(layout.fretX(low) - layout.ring).toBeGreaterThanOrEqual(0);
        expect(layout.fretX(high) + layout.ring).toBeLessThanOrEqual(layout.width);
        for (const fret of range(low, high)) {
          expect(layout.fretX(fret) + layout.radius).toBeLessThan(layout.wireX(fret) - 1.5);
          if (fret > 0) {
            expect(layout.fretX(fret) - layout.radius).toBeGreaterThan(layout.wireX(fret - 1));
          }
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
    const controls = within(screen.getByRole("group", { name: "Griffbrett einstellen" }));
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
    choose("Höchster Bund", 12);
    expect(shown()).toEqual(lageWindow(9, 12));
    choose("Lage", -1);
    expect(shown()).toEqual([0, 12]);
    expect(stage()).toBe(node);

    const played = screen.getByRole("button", { name: "gespielter Griff" });
    expect(played).toHaveTextContent("Aus");
    fireEvent.click(played);
    expect(played).toHaveAttribute("aria-pressed", "true");
    expect(played).toHaveTextContent("Ein");
  }, 20000);
});
