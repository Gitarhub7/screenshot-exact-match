import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { TheoryPage } from "@/components/music/TheoryPage";
import { CompositionPage } from "@/components/music/CompositionPage";
import { defaultPageDocument } from "@/lib/page-content";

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
    expect(screen.queryByRole("link", { name: "Übungen" })).toBeNull();
    expect(screen.getByText(/ohne Notenlesen/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Grundton" })).toHaveClass("w-max", "max-w-full");
    expect(screen.getByRole("navigation", { name: "Lernbereiche" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Griffbrett$/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Tonleiter$/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Akkorde$/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Spielen$/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "1. Töne, Bünde, 5. Bund" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "2. Der G–B-Übergang" })).toBeInTheDocument();
    expect(screen.getByText("G zu B, ein Bund extra, 1 Halbton.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "3. Intervalle" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Kapitel" })).toBeInTheDocument();
    expect(screen.getByText(/Kleine Terz: 3 Halbtöne/)).toBeInTheDocument();
    expect(screen.getByText(/Quinte: 7 Halbtöne/)).toBeInTheDocument();
    expect(screen.getByText("überm. Quarte")).toBeInTheDocument();
    expect(screen.getByText("verm. Quinte")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "4. Tonleiter bauen" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tonleiter bauen zuklappen" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Tonleiter bauen" })).toBeInTheDocument();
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
    expect(screen.getByRole("heading", { name: "4. A-Moll" })).toBeInTheDocument();
    expect(screen.getByText(/Am – F – C – G ist i – VI – III – VII/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "6. Dreiklänge" })).toBeInTheDocument();
    expect(screen.getAllByText(/Ausgangston A auf Saite E, Bund 5/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        (_, node) => node?.textContent === "A · Prime · 0 Halbtöne · Saite E · Bund 5",
      ),
    ).toBeInTheDocument();
    const triadBoard = screen
      .getByRole("img", { name: "Am Dreiklang von Saite E" })
      .closest('[data-testid="fretboard"]');
    expect(triadBoard).toHaveAttribute("data-low-fret", "1");
    expect(triadBoard).toHaveAttribute("data-high-fret", "6");
    expect(triadBoard?.querySelectorAll('[data-testid="fret-marker"]')).toHaveLength(3);
    expect(triadBoard?.textContent).not.toMatch(/Zur Seite wischen/);
    expect(
      screen.getByRole("heading", { name: "10. Licks, Solos, Improvisation" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Saiten vorwärts benennen/)).toBeInTheDocument();
    expect(screen.getAllByText(/Festigen unter/).length).toBeGreaterThan(0);
    expect(screen.queryByRole("heading", { name: /Kirchentonarten/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "maj7" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Vermindert" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Übermäßig" })).toBeNull();
    expect(screen.queryByText("Harmonisch Moll")).toBeNull();
    expect(screen.queryByText("Lernweg in acht Schritten")).toBeNull();
    expect(screen.queryByText("Leitbeispiel")).toBeNull();
    expect(document.querySelector(".theory-tag")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Kapitel" })).toBeNull();
    expect(screen.getByRole("columnheader", { name: "Offene Saite" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Leer" })).toBeNull();
    expect(screen.getByTestId("interval-table").closest(".theory-table")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Übung starten" })).toBeNull();
    expect(screen.getAllByTestId("fretboard").length).toBeGreaterThan(1);
    expect(screen.getByTestId("interval-table")).toHaveTextContent("b3");
    expect(screen.getByTestId("interval-table")).toHaveTextContent("b6");
    expect(screen.getByTestId("interval-table")).toHaveTextContent("b7");
  });

  it("shows admin chapter titles and leads from the loaded database document", () => {
    const stored = defaultPageDocument("theorie");
    stored.fields["lead"] = [{ text: "Admin-Lead aus der Datenbank" }];
    const chapter = stored.sections.find((section) => section.id === "toene");
    if (!chapter) throw new Error("Kapitel 1 fehlt");
    chapter.title = "Das Gitarrenbrett: Töne und Bünde";
    chapter.blocks = [
      {
        id: "h-toene",
        type: "heading",
        level: 2,
        spans: [{ text: "Das Gitarrenbrett: Töne und Bünde" }],
      },
      {
        id: "p-toene",
        type: "paragraph",
        spans: [{ text: "Admin-Kapiteltext zu den Bünden" }],
      },
    ];
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["auth-user"], null);
    client.setQueryData(["profile", "optional"], null);
    client.setQueryData(["page-content", "theorie"], stored);
    render(
      <QueryClientProvider client={client}>
        <TheoryPage />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Admin-Lead aus der Datenbank")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "1. Das Gitarrenbrett: Töne und Bünde" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Admin-Kapiteltext zu den Bünden")).toBeInTheDocument();
  });

  it("keeps b3, b6 and b7 only in the first interval table", () => {
    renderWithQuery(<TheoryPage />);
    for (const name of [
      "Fortgeschritten: vom Grundton aus zählen",
      "Spezielle Tonleitern",
      "Fortgeschritten: fünf Lagen und die volle Leiter",
      "Spezialakkorde: vermindert und übermäßig",
      "Spezialakkorde: Septimen und vermindert",
      "Profi: Guide-Tones",
      "Fortgeschritten: Add9",
    ]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    const pageText = document.body.textContent ?? "";
    const tableText = screen.getByTestId("interval-table").textContent ?? "";
    const outside = pageText.replace(tableText, "");
    expect(outside).not.toMatch(/\bb3\b/);
    expect(outside).not.toMatch(/\bb6\b/);
    expect(outside).not.toMatch(/\bb7\b/);
  });

  it("names the seventh correctly in minor and major and corrects the pentatonic sentence", () => {
    renderWithQuery(<TheoryPage />);
    expect(
      screen.getByText("In A-Moll liegt die Septime der Tonart 10 Halbtöne über dem Grundton."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Spezielle Tonleitern" }));
    expect(
      screen.getByText(
        /Die Moll-Pentatonik lässt die Töne bei 2 und 8 Halbtönen der vollen Leiter weg/,
      ),
    ).toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole("group", { name: "Tongeschlecht" })).getByRole("button", {
        name: "Dur",
      }),
    );
    expect(
      screen.getByText("In A-Dur liegt die Septime der Tonart 11 Halbtöne über dem Grundton.", {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Die Dur-Pentatonik lässt die Töne bei 5 und 11 Halbtönen der vollen Leiter weg/,
      ),
    ).toBeInTheDocument();
  });

  it("collapses a chapter and keeps the heading visible", () => {
    renderWithQuery(<TheoryPage />);
    fireEvent.click(screen.getByRole("button", { name: "Intervalle zuklappen" }));
    expect(screen.getByRole("heading", { name: "3. Intervalle" })).toBeInTheDocument();
    expect(screen.queryByText(/Kleine Terz: 3 Halbtöne/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Intervalle aufklappen" }));
    expect(screen.getByText(/Kleine Terz: 3 Halbtöne/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Kapitel" }), {
      target: { value: "tonart" },
    });
    expect(screen.getByRole("heading", { name: "4. A-Moll" })).toBeInTheDocument();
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
    const dimBoard = screen
      .getByRole("img", { name: "Adim Dreiklang von Saite E" })
      .closest('[data-testid="fretboard"]');
    expect(Number(dimBoard?.getAttribute("data-high-fret"))).toBeLessThanOrEqual(6);
    expect(dimBoard?.querySelectorAll('[data-testid="fret-marker"]')).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Spezielle Tonleitern" }));
    expect(screen.getByText("Harmonisch Moll")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lernweg in acht Schritten" })).toBeNull();
  });

  it("reveals church modes expanded when special scales are on", () => {
    renderWithQuery(<TheoryPage />, true);
    expect(screen.getByRole("heading", { name: "11. Kirchentonarten Profi" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dorisch" })).toBeInTheDocument();
    expect(screen.getByText("A · B · C · D · E · F# · G")).toBeInTheDocument();
    expect(screen.getByText("Harmonisch Moll")).toBeInTheDocument();
    expect(screen.getByText("Melodisch Moll")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "maj7" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Kirchentonarten und spezielle Tonleitern" }),
    ).toBeNull();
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
