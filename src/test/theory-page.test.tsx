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

describe("theory page", { timeout: 20000 }, () => {
  it("opens on A minor and keeps the required path visible", () => {
    renderWithQuery(<TheoryPage />);
    expect(screen.getByRole("heading", { name: "Theorie" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Übungen" })).toBeInTheDocument();
    expect(screen.getByText(/ohne Notenlesen/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Grundton" })).toHaveClass("w-max", "max-w-full");
    expect(screen.getByRole("heading", { name: "1. Töne, Bünde, 5. Bund" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "2. Der G–B-Übergang" })).toBeInTheDocument();
    expect(screen.getByText("G zu B, ein Bund extra, 1 Halbton.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "3. Intervalle" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Kapitel" })).toBeInTheDocument();
    expect(screen.getByText(/Kleine Terz: 3 Halbtöne/)).toBeInTheDocument();
    expect(screen.getByText(/Quinte: 7 Halbtöne/)).toBeInTheDocument();
    expect(screen.getByText("überm. Quarte")).toBeInTheDocument();
    expect(screen.getByText("verm. Quinte")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "4. Tonleiter bauen" })).toBeInTheDocument();
    expect(screen.getByText(/7 von 12 Tönen/)).toBeInTheDocument();
    expect(
      screen.getByText(/Halbton-Eselsbrücke Moll: 1 Halbton zwischen 2 und 3/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Halbton-Eselsbrücke Dur: 1 Halbton zwischen 3 und 4/),
    ).toBeInTheDocument();
    expect(screen.getAllByText("A · B · C · D · E · F · G").length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        "2 Halbtöne – 1 Halbton – 2 Halbtöne – 2 Halbtöne – 1 Halbton – 2 Halbtöne – 2 Halbtöne",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "5. A-Moll" })).toBeInTheDocument();
    expect(screen.getByText(/Am – F – C – G ist i – VI – III – VII/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "7. Dreiklänge" })).toBeInTheDocument();
    expect(screen.getAllByText(/Ausgangston A auf Saite E, Bund 5/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: "11. Licks, Solos, Improvisation" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Saiten vorwärts benennen/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "12. Kirchentonarten" })).toBeNull();
    expect(screen.queryByRole("button", { name: "maj7" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Vermindert" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Übermäßig" })).toBeNull();
    expect(screen.queryByText("Harmonisch Moll")).toBeNull();
    expect(screen.queryByText("Lernweg in acht Schritten")).toBeNull();
    expect(screen.queryByText("Leitbeispiel")).toBeNull();
    expect(document.querySelector(".theory-tag")).toBeNull();
    expect(screen.queryByRole("button", { name: "Übung starten" })).toBeNull();
    expect(screen.getAllByTestId("fretboard").length).toBeGreaterThan(1);
  });

  it("collapses a chapter and keeps the heading visible", () => {
    renderWithQuery(<TheoryPage />);
    fireEvent.click(screen.getByRole("button", { name: "Intervalle zuklappen" }));
    expect(screen.getByRole("heading", { name: "3. Intervalle" })).toBeInTheDocument();
    expect(screen.queryByText(/Kleine Terz: 3 Halbtöne/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Intervalle aufklappen" }));
    expect(screen.getByText(/Kleine Terz: 3 Halbtöne/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Kapitel" }), {
      target: { value: "tonleiter" },
    });
    expect(screen.getByRole("heading", { name: "4. Tonleiter bauen" })).toBeInTheDocument();
  });

  it("keeps advanced and special material closed until opened", () => {
    renderWithQuery(<TheoryPage />);
    fireEvent.click(
      screen.getByRole("button", { name: "Spezialakkorde: Septimen und vermindert" }),
    );
    expect(screen.getByRole("button", { name: "maj7" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vermindert" })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Spezialakkorde: vermindert und übermäßig" }),
    );
    expect(screen.getByRole("button", { name: "Übermäßig" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Spezielle Tonleitern" }));
    expect(screen.getByText("Harmonisch Moll")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lernweg in acht Schritten" })).toBeNull();
  });

  it("reveals church modes closed when special scales are on", () => {
    renderWithQuery(<TheoryPage />, true);
    expect(screen.getByRole("heading", { name: "12. Kirchentonarten" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dorisch" })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Kirchentonarten und spezielle Tonleitern" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Dorisch" }));
    expect(screen.getByText("A · B · C · D · E · F# · G")).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole("button", { name: "Lick" }));
    expect(screen.getByRole("button", { name: "Bild exportieren" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "PDF exportieren" })).toBeInTheDocument();
  });
});
