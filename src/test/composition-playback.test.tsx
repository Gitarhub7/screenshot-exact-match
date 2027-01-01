import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BuilderAdmin } from "@/components/admin/BuilderAdmin";
import { CompositionPage } from "@/components/music/CompositionPage";
import { MelodyBuilder } from "@/components/music/PhraseBuilder";
import type { LickContent } from "@/music/core/content";
import type { PlaybackOptions } from "@/music/audio/engine";
import {
  BUILDER_TECHNIQUES,
  PRIMARY_TECHNIQUES,
  TECHNIQUE_LABELS,
  emptyLickContent,
  isBendTechnique,
  isLastToneTechnique,
  isLinkedTechnique,
} from "@/music/core/builder";
import { ARTICULATION_LABELS } from "@/music/core/progression";
import { keyFromPc } from "@/music/core/theory";
import { realizeLick } from "@/music/guitar/realize";
import { guitarAudioEvents } from "@/music/audio/schedule";

const startPlayback = vi.hoisted(() =>
  vi.fn(async (options: PlaybackOptions) => {
    const beat = startPlayback.mock.calls.length / 10;
    if (startPlayback.mock.calls.length <= 4) {
      window.setTimeout(() => options.onBeat?.(beat), 0);
    }
    return { stop: vi.fn() };
  }),
);
const unlockAudio = vi.hoisted(() => vi.fn());

vi.mock("@/lib/data", () => ({
  authUserQuery: { queryKey: ["auth-user"], queryFn: async () => null },
  optionalProfileQuery: { queryKey: ["profile", "optional"], queryFn: async () => null },
}));
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("@/hooks/use-guitar", () => ({
  useGuitar: () => ({
    maxFret: 15,
    naming: "international",
    guitarType: "western",
    signedIn: true,
    showSpecialModes: false,
    profileGuitar: "western",
  }),
}));
vi.mock("@/lib/admin/api", async () => {
  const { bundledTemplates } = await import("@/lib/bundled-templates");
  const { builderFromRow } = await import("@/lib/admin/builder");
  return {
    adminErrorMessage: (error: Error) => error.message,
    adminBuilderQuery: {
      queryKey: ["admin", "builder"],
      queryFn: async () => ({
        writable: true,
        items: bundledTemplates()
          .map(builderFromRow)
          .filter((item) => item !== null),
      }),
    },
    saveBuilder: vi.fn(async () => {}),
    setBuilderStatus: vi.fn(async () => {}),
    deleteBuilder: vi.fn(async () => {}),
  };
});
vi.mock("@/music/audio/engine", async (original) => ({
  ...(await original<typeof import("@/music/audio/engine")>()),
  audioSupported: () => true,
  unlockAudio,
  startPlayback,
}));

afterEach(() => {
  cleanup();
  startPlayback.mockClear();
  unlockAudio.mockClear();
});

function renderWithQuery(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["auth-user"], null);
  client.setQueryData(["profile", "optional"], null);
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function MelodyHarness() {
  const [content, setContent] = useState<LickContent>(() => ({
    ...emptyLickContent("lick"),
    position: 3,
  }));
  return (
    <MelodyBuilder
      title="Eigenes Lick"
      content={content}
      naming="international"
      maxFret={15}
      guitarType="western"
      onChange={setContent}
    />
  );
}

describe("builder playback", () => {
  it("turns a composed lick into guitar audio events", () => {
    const piece = realizeLick(emptyLickContent("lick"), keyFromPc(9, "minor"), {
      maxFret: 15,
      position: 5,
    });
    const events = guitarAudioEvents(piece);
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event.instrument === "guitar" && event.midi !== undefined)).toBe(
      true,
    );
  });

  it("keeps composition playback running after the playhead moves", async () => {
    renderWithQuery(<CompositionPage />);
    fireEvent.click(screen.getByRole("button", { name: "Loop starten" }));
    await waitFor(() => expect(startPlayback).toHaveBeenCalled());
    expect(unlockAudio).toHaveBeenCalled();
    const first = startPlayback.mock.calls[0]?.[0];
    expect(first?.events.some((event) => event.instrument === "guitar")).toBe(true);
    await waitFor(() => expect(screen.getByRole("button", { name: "Stopp" })).toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(startPlayback).toHaveBeenCalledTimes(1);
  });

  it("uses compact technique buttons and applies vibrato to the last tone", async () => {
    renderWithQuery(<CompositionPage />);
    expect(screen.getByRole("button", { name: "Pull" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hammer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Slide" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bend" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vibrato" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Weitere" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Artikulation" })).toBeNull();
    expect(screen.getByTestId("mini-player").className).toMatch(/left-1\/2/);
    expect(screen.getByTestId("practice-player")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Metronom" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Vibrato" }));
    expect(screen.getByText(/~ Vibrato/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vibrato" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Weitere" }), {
      target: { value: "harmonic" },
    });
    expect(screen.getByText(/Zeichen:.*Harmonic/)).toBeInTheDocument();
    expect(screen.getByText(/Zeichen:/).textContent).not.toMatch(/Tapping/);
    expect(screen.getByRole("combobox", { name: "Weitere" })).toHaveValue("");
  });

  it("keeps only the pending technique active and writes two hammers as 3h5h7", () => {
    render(<MelodyHarness />);
    const tap = (string: number, fret: number) => {
      const marker = document.querySelector(
        `[data-testid="fret-marker"][data-string="${string}"][data-fret="${fret}"]`,
      );
      expect(marker).toBeTruthy();
      fireEvent.click(marker!);
    };
    const pressed = () =>
      PRIMARY_TECHNIQUES.filter(
        (technique) =>
          screen
            .getByRole("button", { name: TECHNIQUE_LABELS[technique] })
            .getAttribute("aria-pressed") === "true",
      );

    tap(1, 3);
    fireEvent.click(screen.getByRole("button", { name: "Hammer" }));
    expect(pressed()).toEqual(["hammer"]);
    fireEvent.click(screen.getByRole("button", { name: "Pull" }));
    expect(pressed()).toEqual(["pull"]);
    fireEvent.click(screen.getByRole("button", { name: "Hammer" }));
    expect(pressed()).toEqual(["hammer"]);
    tap(1, 5);
    expect(pressed()).toEqual([]);
    expect(screen.getByRole("button", { name: "Hammer" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "Hammer" }));
    expect(pressed()).toEqual(["hammer"]);
    tap(1, 7);
    expect(pressed()).toEqual([]);
    const cells = screen
      .getAllByTestId("tab-note")
      .filter((note) => note.getAttribute("data-string") === "1")
      .map((note) => note.textContent);
    expect(cells.slice(-3)).toEqual(["3", "5h", "7h"]);
  }, 15000);

  it("runs every technique procedure and marks the tab", () => {
    render(<MelodyHarness />);
    const tap = (string: number, fret: number) => {
      const marker = document.querySelector(
        `[data-testid="fret-marker"][data-string="${string}"][data-fret="${fret}"]`,
      );
      expect(marker).toBeTruthy();
      fireEvent.click(marker!);
    };
    const resetAddedNotes = () => {
      const remove = screen.getByRole("button", { name: "Letztes Event löschen" });
      for (let step = 0; step < 8; step++) {
        if ((document.querySelector("ol")?.querySelectorAll("li").length ?? 0) <= 1) return;
        fireEvent.click(remove);
      }
    };

    for (const technique of BUILDER_TECHNIQUES) {
      resetAddedNotes();
      tap(1, 5);
      if ((PRIMARY_TECHNIQUES as readonly string[]).includes(technique)) {
        fireEvent.click(screen.getByRole("button", { name: TECHNIQUE_LABELS[technique] }));
      } else {
        fireEvent.change(screen.getByRole("combobox", { name: "Weitere" }), {
          target: { value: technique },
        });
      }
      if (isLinkedTechnique(technique) || isBendTechnique(technique)) {
        if ((PRIMARY_TECHNIQUES as readonly string[]).includes(technique)) {
          expect(screen.getByRole("button", { name: TECHNIQUE_LABELS[technique] })).toHaveAttribute(
            "aria-pressed",
            "true",
          );
        } else {
          expect(screen.getByRole("combobox", { name: "Weitere" })).toHaveValue(technique);
        }
        tap(1, technique === "pull" ? 3 : 7);
      } else {
        expect(isLastToneTechnique(technique)).toBe(true);
      }
      expect(
        PRIMARY_TECHNIQUES.filter(
          (id) =>
            screen
              .getByRole("button", { name: TECHNIQUE_LABELS[id] })
              .getAttribute("aria-pressed") === "true",
        ),
      ).toEqual([]);
      expect(screen.getByRole("combobox", { name: "Weitere" })).toHaveValue("");
      const sign = ARTICULATION_LABELS[technique].sign;
      expect(
        screen.getAllByTestId("tab-note").some((note) => note.textContent?.includes(sign)),
        technique,
      ).toBe(true);
      expect(
        screen.getByText(
          new RegExp(
            `${sign.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} ${TECHNIQUE_LABELS[technique]}`,
          ),
        ),
      ).toBeInTheDocument();
    }
  }, 30000);

  it("keeps admin lick playback running after the playhead moves", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BuilderAdmin />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Lick anlegen" }));
    fireEvent.click(screen.getByRole("button", { name: "Loop starten" }));
    await waitFor(() => expect(startPlayback).toHaveBeenCalled());
    expect(unlockAudio).toHaveBeenCalled();
    const first = startPlayback.mock.calls[0]?.[0];
    expect(first?.events.some((event) => event.instrument === "guitar")).toBe(true);
    await waitFor(() => expect(screen.getByRole("button", { name: "Stopp" })).toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(startPlayback).toHaveBeenCalledTimes(1);
  });
});
