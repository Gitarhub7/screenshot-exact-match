import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BuilderAdmin } from "@/components/admin/BuilderAdmin";
import { CompositionPage } from "@/components/music/CompositionPage";
import type { PlaybackOptions } from "@/music/audio/engine";
import { emptyLickContent } from "@/music/core/builder";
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
    expect(screen.getByTestId("mini-player")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Vibrato" }));
    expect(screen.getByText(/~ Vibrato/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Weitere" }), {
      target: { value: "harmonic" },
    });
    expect(screen.getByText(/Zeichen:.*Harmonic/)).toBeInTheDocument();
    expect(screen.getByText(/Zeichen:/).textContent).not.toMatch(/Tapping/);
  });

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
