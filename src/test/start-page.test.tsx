import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { StartPage } from "@/components/music/StartPage";
import { bundledExercises } from "@/lib/bundled-exercises";
import { bundledTemplates } from "@/lib/bundled-templates";
import { startTrialExercises } from "@/lib/start-exercises";
import { rankExercises } from "@/lib/exercises";

const navigate = vi.fn();

vi.mock("@/lib/data", () => ({
  authUserQuery: { queryKey: ["auth-user"], queryFn: async () => null },
  optionalProfileQuery: { queryKey: ["profile", "optional"], queryFn: async () => null },
  templatesQuery: { queryKey: ["templates"], queryFn: async () => [] },
  exercisesQuery: { queryKey: ["exercises"], queryFn: async () => [] },
}));
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));

afterEach(() => {
  cleanup();
  navigate.mockReset();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function renderStart() {
  vi.stubGlobal("AudioContext", class {});
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["templates"], bundledTemplates());
  client.setQueryData(["exercises"], bundledExercises());
  render(
    <QueryClientProvider client={client}>
      <Suspense fallback={null}>
        <StartPage />
      </Suspense>
    </QueryClientProvider>,
  );
}

function trialCard(name: string) {
  return screen.getByRole("heading", { name }).closest("li")!;
}

describe("guest homepage", { timeout: 20000 }, () => {
  it("shows the playable A-minor start with three trials and no fake proof", async () => {
    renderStart();
    expect(
      screen.getByRole("heading", { name: "Du kennst die Akkorde. Jetzt mach Musik daraus." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Lerne über echte Akkordfolgen welche Töne wann passen bis du frei in jeder Tonart und Lage spielst.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Am – F – C – G")).toBeInTheDocument();
    expect(screen.getByTestId("bpm")).toHaveTextContent("100");
    expect(screen.getByRole("button", { name: "Loop starten" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Puls" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Backing" })).toBeChecked();
    expect(screen.getByTestId("fretboard")).toHaveClass("fretboard-stage-hero");
    expect(screen.getAllByTestId("fret-marker").length).toBeGreaterThan(0);
    expect(screen.getByText("Fortschritt 0/3")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Grundton" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Terz" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Drei Töne" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Weitere Übungen" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alle Tonarten und Lagen" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Westerngitarre und E-Gitarre" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Backing Tracks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Konzept vor Muster" })).toBeInTheDocument();
    expect(screen.queryByText(/testimonial|kundenstimmen|nutzer weltweit/i)).toBeNull();
    await waitFor(() => {
      expect(screen.getByText(/Spiele bei jedem Akkordwechsel den Grundton/)).toBeInTheDocument();
    });
  });

  it("sends Weitere Übungen to email signup", () => {
    renderStart();
    fireEvent.click(screen.getByRole("button", { name: "Weitere Übungen" }));
    expect(navigate).toHaveBeenCalledWith({
      to: "/auth",
      search: { mode: "signup", next: "/" },
    });
  });

  it("opens signup after the third trial is checked off", async () => {
    renderStart();
    const trials = startTrialExercises(rankExercises(bundledExercises()));
    const labels = ["Grundton", "Terz", "Drei Töne"] as const;

    for (const [index, exercise] of trials.entries()) {
      const card = trialCard(labels[index]!);
      const start = within(card).queryByRole("button", { name: "Übung starten" });
      if (start) fireEvent.click(start);
      for (const step of exercise.steps) {
        fireEvent.click(within(card).getByLabelText(step));
      }
      fireEvent.click(within(card).getByRole("button", { name: "Übung abhaken" }));
      await waitFor(() => {
        expect(within(card).getByText("Geschafft")).toBeInTheDocument();
      });
    }

    await waitFor(() => {
      expect(screen.getByText("Fortschritt 3/3")).toBeInTheDocument();
      expect(navigate).toHaveBeenCalledWith({
        to: "/auth",
        search: { mode: "signup", next: "/" },
      });
    });
  });
});
