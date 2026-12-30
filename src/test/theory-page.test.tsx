import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { TheoryPage } from "@/components/music/TheoryPage";
import { CompositionPage } from "@/components/music/CompositionPage";

vi.mock("@/lib/data", () => ({
  authUserQuery: { queryKey: ["auth-user"], queryFn: async () => null },
  optionalProfileQuery: { queryKey: ["profile", "optional"], queryFn: async () => null },
}));
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderWithQuery(ui: ReactNode, special = false) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["auth-user"], special ? { id: "u1" } : null);
  client.setQueryData(
    ["profile", "optional"],
    special ? { id: "u1", show_special_modes: true, note_naming: "international" } : null,
  );
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("theory page", () => {
  it("shows scale steps, intervals, chords and string triads without exercises", () => {
    renderWithQuery(<TheoryPage />);
    expect(screen.getByRole("heading", { name: "Theorie" })).toBeInTheDocument();
    expect(screen.getByText("C · D · E · F · G · A · B")).toBeInTheDocument();
    expect(screen.getByText("Ganzton – Ganzton – Halbton – Ganzton – Ganzton – Ganzton – Halbton")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Kirchentonarten" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Intervalle" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Akkorde" })).toBeInTheDocument();
    for (const name of [
      "Dur",
      "Moll",
      "maj7",
      "m7",
      "Dominantsept",
      "Vermindert",
      "Sus2",
      "Sus4",
      "Powerchord",
    ]) {
      expect(screen.getAllByRole("button", { name }).length).toBeGreaterThan(0);
    }
    expect(
      screen.getByRole("heading", { name: "Dur- und Moll-Dreiklänge von jeder Saite" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ausgangston A auf Saite E, Bund 5/)).toBeInTheDocument();
    expect(screen.queryByText("Übungen")).toBeNull();
    expect(screen.queryByRole("button", { name: "Übung starten" })).toBeNull();
    expect(screen.getAllByTestId("fretboard").length).toBeGreaterThan(1);
  });

  it("reveals church modes when special scales are on", () => {
    renderWithQuery(<TheoryPage />, true);
    expect(screen.getByRole("heading", { name: "Kirchentonarten" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dorisch" }));
    expect(screen.getByText("C · D · Eb · F · G · A · Bb")).toBeInTheDocument();
  });
});

describe("composition page", () => {
  it("opens the builder for own ideas", () => {
    renderWithQuery(<CompositionPage />);
    expect(screen.getByRole("heading", { name: "Komposition" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lick" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Akkord" }));
    expect(screen.getByRole("button", { name: "Akkord" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Eigener Akkord" })).toBeInTheDocument();
  });
});
