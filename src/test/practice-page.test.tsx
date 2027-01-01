import { Suspense, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PracticePage } from "@/components/music/PracticePage";
import { bundledExercises } from "@/lib/bundled-exercises";
import { bundledTemplates } from "@/lib/bundled-templates";
import type { WorkspaceSearch } from "@/lib/workspace-search";
import { SEED_PROGRESSIONS } from "@/music/core/seed-templates";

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
  localStorage.clear();
});

function renderPage(user: { id: string } | null = { id: "test-user" }) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["templates"], bundledTemplates());
  client.setQueryData(["exercises"], bundledExercises());
  client.setQueryData(["auth-user"], user);
  client.setQueryData(["profile", "optional"], null);
  function Host() {
    const [search, setSearch] = useState<WorkspaceSearch>({});
    return (
      <PracticePage
        search={search}
        onSearch={(patch) => setSearch((prev) => ({ ...prev, ...patch }))}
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
  const sections = within(screen.getByRole("group", { name: "Übungsbereich" }));
  return (name: string) => sections.getByRole("button", { name });
}

const params = () => within(screen.getByTestId("constraints"));

function expectNoteNames() {
  expect(screen.queryByRole("combobox", { name: "Anzeige" })).toBeNull();
  const markers = screen.getAllByTestId("fret-marker");
  expect(markers.length).toBeGreaterThan(0);
  for (const marker of markers) expect(marker.textContent).toMatch(/^[A-H]/);
}

function expectHiddenNoteNames() {
  const markers = screen.getAllByTestId("fret-marker");
  expect(markers.length).toBeGreaterThan(0);
  for (const marker of markers) expect(marker.textContent).toBe("");
}

function diagramTargetNotes(): Record<string, string[]> {
  const notes: Record<string, string[]> = {};
  for (const diagram of screen.getAllByTestId("chord-diagram")) {
    const name = diagram.querySelector(".font-display")?.textContent ?? "";
    const marked = [...diagram.querySelectorAll('[data-target="true"]')].map(
      (node) => node.textContent?.trim() ?? "",
    );
    notes[name] = [...new Set(marked)];
  }
  return notes;
}

describe("Übungen page", { timeout: 40000 }, () => {
  it("starts with the chord progression and switches between the three sections", () => {
    const section = renderPage();
    expect(section("Akkordfolge")).toHaveAttribute("aria-pressed", "true");
    expect(params().getByRole("combobox", { name: "Wähle eine Akkordfolge" })).toBeInTheDocument();
    expect(screen.getByTestId("constraints")).toHaveClass("flex", "flex-wrap");
    for (const name of ["Wähle eine Akkordfolge", "Tonart", "Lage"]) {
      expect(params().getByRole("combobox", { name })).toHaveClass("w-max", "max-w-full");
    }
    expectNoteNames();

    fireEvent.click(section("Skala"));
    expect(section("Skala")).toHaveAttribute("aria-pressed", "true");
    for (const name of ["Grundton", "Tonleiter", "Lage", "Intervall"]) {
      expect(params().getByRole("combobox", { name })).toHaveClass("w-max", "max-w-full");
    }
    expect(screen.queryByRole("group", { name: "Tab-Inhalt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Übungstab" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Backingtab" })).toBeNull();
    expect(screen.getByText("Beispieltab")).toBeInTheDocument();
    expect(screen.getByTestId("tab-area")).toHaveAttribute("data-tab-role", "beispiel");
    expect(screen.getByTestId("tab")).toBeInTheDocument();
    const scales = params().getByRole("combobox", { name: "Tonleiter" });
    expect(within(scales).queryByRole("option", { name: "Dorisch" })).toBeNull();
    expect(within(scales).queryByRole("option", { name: "Melodisch Moll" })).toBeNull();
    expect(within(scales).getByRole("option", { name: "Moll" })).toBeInTheDocument();
    expect(screen.queryByText("Akkordtöne")).toBeNull();
    expect(screen.getByText("Tonleiterton")).toBeInTheDocument();
    expectNoteNames();

    fireEvent.click(section("Akkorde"));
    expect(params().getByRole("combobox", { name: "Akkordtyp" })).toHaveClass(
      "w-max",
      "max-w-full",
    );
    expect(screen.queryByRole("group", { name: "Tab-Inhalt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Übungstab" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Backingtab" })).toBeNull();
    expect(screen.queryByText("Beispieltab")).toBeNull();
    expect(within(screen.getByTestId("tab-area")).getByText("Tab")).toBeInTheDocument();
    expect(screen.getByTestId("tab-area")).toHaveAttribute("data-tab-role", "tab");
    expect(
      screen.getByText(
        "Tipp: Ein Dreiklang reicht oft. Bass- oder Oktavton weglassen funktioniert meist sehr gut. Barré Akkorde können als Powerchord mit Terz gespielt werden.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId("tab")).toBeInTheDocument();
    expect(screen.getAllByTestId("chord-diagram").length).toBeGreaterThan(1);
    const qualities = params().getByRole("combobox", { name: "Akkordtyp" });
    expect(within(qualities).queryByRole("option", { name: "Moll mit großer Septime" })).toBeNull();
    expect(
      within(qualities).queryByRole("option", { name: "Dur mit großer Septime und #11" }),
    ).toBeNull();
    expect(params().queryByRole("combobox", { name: "Tonleiter" })).toBeNull();
    expect(screen.getAllByTestId("chord-diagram").length).toBeGreaterThan(0);

    fireEvent.click(section("Akkordfolge"));
    expect(screen.getByText("Akkordtöne")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Grundton/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /^Akkordtöne/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /^Tonleiterton/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /^Grifftöne/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.queryByRole("button", { name: /^Zielton/ })).toBeNull();
    expect(screen.getByTestId("fretboard-legend")).toHaveClass("flex-wrap");
    expect(params().queryByRole("combobox", { name: "Variante" })).toBeNull();
    expect(screen.getByRole("group", { name: "Variante" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Am anpassen" })).toBeInTheDocument();
    expect(screen.getByTestId("fretboard-box")).toBeInTheDocument();
    expect(screen.getAllByTestId("chord-diagram").length).toBeGreaterThan(0);
    expect(screen.getByTestId("tab")).toBeInTheDocument();
    expect(screen.getByText("Aktuell")).toBeInTheDocument();
    expect(screen.getByText("Als Nächstes")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Tab-Inhalt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Übungstab" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Lick" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Solo" })).toBeNull();
    expect(screen.queryByText(/Jede Lage zeigt/)).toBeNull();
    expect(screen.queryByText("Grundton des Akkords")).toBeNull();
    expect(screen.queryByText("weiterer Akkordton")).toBeNull();
    expect(screen.queryByText("Ton der Tonleiter")).toBeNull();
    expect(screen.queryByText("gespielter Griff")).toBeNull();
    const progressionSelect = params().getByRole("combobox", { name: "Wähle eine Akkordfolge" });
    expect(progressionSelect).toHaveTextContent("Am – F – C – G");
    expect(progressionSelect.textContent).not.toMatch(/Moll|Dur/);
    expect(progressionSelect.textContent).not.toMatch(/[ivxIVX]+ –/);
  });

  it("lets a progression chord change root, power, sus, add and seventh freely", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Am anpassen" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Akkord ändern" })).toBeInTheDocument();
    expect(within(dialog).getByText("Grundton")).toBeInTheDocument();
    expect(within(dialog).getByText("Akkordtyp")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "b3" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "sus4" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Csus4 anpassen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Csus4 anpassen" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "add9" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Cadd9 anpassen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cadd9 anpassen" }));
    const seventhButtons = within(screen.getByRole("dialog")).getAllByRole("button", { name: "7" });
    fireEvent.click(seventhButtons[seventhButtons.length - 1]!);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "C7 anpassen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "C7 anpassen" }));
    const qualityButtons = within(screen.getByRole("dialog")).getAllByRole("button", { name: "5" });
    fireEvent.click(qualityButtons[qualityButtons.length - 1]!);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "C5 anpassen" })).toBeInTheDocument();
  });

  it("shows note names for interval targets and during scale exercises", async () => {
    const section = renderPage();
    fireEvent.click(section("Skala"));
    const intervals = params().getByRole("combobox", { name: "Intervall" });
    fireEvent.change(intervals, { target: { value: "#4" } });
    fireEvent.click(screen.getAllByTestId("fret-marker")[0]!);
    expect(document.querySelector('[data-target="true"]')).not.toBeNull();
    expectNoteNames();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Alle Übungen" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Alle Übungen" }));
    const overview = within(screen.getByRole("dialog", { name: "Alle Übungen" }));
    fireEvent.click(
      overview
        .getByText("5 · Moll-Pentatonik in einer Lage")
        .closest("li")!
        .querySelector("button")!,
    );
    expect(screen.getByRole("button", { name: "Übung beenden" })).toBeInTheDocument();
    expectNoteNames();

    fireEvent.click(section("Akkorde"));
    fireEvent.click(section("Skala"));
    expect(screen.queryByRole("button", { name: "Übung beenden" })).toBeNull();
    expectNoteNames();
  });

  it("hides note names only while a hideLabels exercise is running", async () => {
    const section = renderPage();
    fireEvent.click(section("Skala"));
    expectNoteNames();
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: "Übung starten" }).length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Übung starten" })[0]!);
    expect(screen.getByRole("button", { name: "Übung beenden" })).toBeInTheDocument();
    expectHiddenNoteNames();
    fireEvent.click(screen.getByRole("button", { name: "Übung beenden" }));
    expectNoteNames();
  });

  it("shows the lick builder only after a lick exercise starts", async () => {
    const section = renderPage();
    fireEvent.click(section("Skala"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Alle Übungen" })).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: "Lick anpassen" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Alle Übungen" }));
    const overview = within(screen.getByRole("dialog", { name: "Alle Übungen" }));
    fireEvent.click(
      overview
        .getByText("9 · Pentatonik-Lick über einen Takt")
        .closest("li")!
        .querySelector("button")!,
    );
    expect(screen.getByRole("button", { name: "Lick anpassen" })).toBeInTheDocument();
    expect(screen.getByText("Übungstab")).toBeInTheDocument();
    expect(screen.getByTestId("tab-area")).toHaveAttribute("data-tab-role", "uebung");
    expect(screen.queryByRole("button", { name: "Backingtab" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Lick anpassen" }));
    expect(screen.getByLabelText("Griffbrett des Builders")).toBeInTheDocument();
  });

  it("lets guests start free scale exercises and asks them to log in for the rest", async () => {
    const section = renderPage(null);
    fireEvent.click(section("Skala"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Für Übungen anmelden" })).toBeInTheDocument();
    });
    expect(screen.getAllByRole("button", { name: "Übung starten" }).length).toBeGreaterThan(0);
    expect(screen.getByText("Saiten vorwärts benennen")).toBeInTheDocument();
  });

  it("keeps the backing tab on the chord progression until an exercise starts", () => {
    renderPage(null);
    expect(screen.queryByRole("group", { name: "Tab-Inhalt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Übungstab" })).toBeNull();
    expect(screen.getByTestId("tab")).toBeInTheDocument();
    expect(screen.getByTestId("tab-area")).toHaveAttribute("data-tab-role", "backing");
  });

  it("shows a dynamic Übungstab for the root exercise and keeps the backing switch", async () => {
    vi.stubGlobal("AudioContext", class {});
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Alle Übungen" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Alle Übungen" }));
    const overview = within(screen.getByRole("dialog", { name: "Alle Übungen" }));
    fireEvent.click(
      overview.getByText("1 · Grundton als Anker").closest("li")!.querySelector("button")!,
    );
    expect(screen.getByRole("button", { name: "Übungstab" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Backingtab" })).toBeInTheDocument();
    const tab = screen.getByTestId("tab");
    const tabSwitch = screen.getByRole("group", { name: "Tab-Inhalt" });
    expect(tab.compareDocumentPosition(tabSwitch) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId("practice-tab-dock")).toContainElement(tabSwitch);
    expect(screen.getByTestId("mini-player").className).toMatch(/left-1\/2/);
    expect(screen.getByTestId("mini-player").className).toMatch(/-translate-x-1\/2/);
    const player = within(screen.getByTestId("mini-player"));
    expect(player.getByRole("button", { name: "Loop starten" })).toBeInTheDocument();
    expect(player.queryByRole("button", { name: "Metronom" })).toBeNull();
    expect(player.queryByRole("button", { name: "Beat" })).toBeNull();
    expect(player.queryByRole("button", { name: "Akkorde" })).toBeNull();
    expect(screen.getByRole("group", { name: "Einstellungen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Übung beenden" }));
    expect(screen.queryByRole("button", { name: "Übungstab" })).toBeNull();
    vi.unstubAllGlobals();
  });

  it("shows the Übungstab first for a lick or solo and still allows the backing tab", async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Alle Übungen" })).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: "Übungstab" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Alle Übungen" }));
    const overview = within(screen.getByRole("dialog", { name: "Alle Übungen" }));
    fireEvent.click(
      overview
        .getByText("4 · Ein-Takt-Lick in der Pentatonik")
        .closest("li")!
        .querySelector("button")!,
    );
    expect(screen.getByRole("group", { name: "Tab-Inhalt" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Übungstab" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Backingtab" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    fireEvent.click(screen.getByRole("button", { name: "Backingtab" }));
    expect(screen.getByRole("button", { name: "Backingtab" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Übung beenden" }));
    expect(screen.queryByRole("button", { name: "Übungstab" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Alle Übungen" }));
    const again = within(screen.getByRole("dialog", { name: "Alle Übungen" }));
    fireEvent.click(
      again.getByText("7 · Kurzes Solo mit Tab").closest("li")!.querySelector("button")!,
    );
    expect(screen.getByRole("button", { name: "Übungstab" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Übung beenden" }));
    expect(screen.queryByRole("group", { name: "Tab-Inhalt" })).toBeNull();
  });

  it("hides the scale tab while a finding exercise hides the notes", async () => {
    const section = renderPage();
    fireEvent.click(section("Skala"));
    expect(screen.getByText("Beispieltab")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: "Übung starten" }).length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Übung starten" })[0]!);
    expect(screen.queryByText("Übungstab")).toBeNull();
    expect(screen.queryByText("Beispieltab")).toBeNull();
    expect(screen.queryByTestId("tab-area")).toBeNull();
  });

  it("shows the scale Übungstab after a scale exercise is chosen", async () => {
    const section = renderPage();
    fireEvent.click(section("Skala"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Alle Übungen" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Alle Übungen" }));
    const overview = within(screen.getByRole("dialog", { name: "Alle Übungen" }));
    fireEvent.click(
      overview
        .getByText("5 · Moll-Pentatonik in einer Lage")
        .closest("li")!
        .querySelector("button")!,
    );
    expect(screen.getByText("Übungstab")).toBeInTheDocument();
    expect(screen.getByTestId("tab-area")).toHaveAttribute("data-tab-role", "uebung");
    expect(screen.queryByRole("button", { name: "Backingtab" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Übung beenden" }));
    expect(screen.getByText("Beispieltab")).toBeInTheDocument();
  });

  it("shows the chord Übungstab after a chord exercise is chosen", async () => {
    const section = renderPage();
    fireEvent.click(section("Akkorde"));
    expect(within(screen.getByTestId("tab-area")).getByText("Tab")).toBeInTheDocument();
    expect(screen.queryByText("Beispieltab")).toBeNull();
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: "Übung starten" }).length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Übung starten" })[0]!);
    expect(screen.getByText("Übungstab")).toBeInTheDocument();
    expect(screen.getByTestId("tab-area")).toHaveAttribute("data-tab-role", "uebung");
    expect(screen.queryByRole("button", { name: "Backingtab" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Übung beenden" }));
    expect(within(screen.getByTestId("tab-area")).getByText("Tab")).toBeInTheDocument();
    expect(screen.queryByText("Beispieltab")).toBeNull();
  });

  it("marks each chord diagram with that chord's own target tone", async () => {
    renderPage();
    expect(document.querySelector('[data-testid="chord-diagram"] [data-target="true"]')).toBeNull();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Alle Übungen" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Alle Übungen" }));
    const overview = within(screen.getByRole("dialog", { name: "Alle Übungen" }));
    fireEvent.click(
      overview.getByText("2 · Lande auf der Terz").closest("li")!.querySelector("button")!,
    );
    expect(diagramTargetNotes()).toEqual({ Am: ["C"], F: ["A"], C: ["E"], G: ["B"] });
    fireEvent.click(screen.getByRole("button", { name: "Übung beenden" }));
    expect(document.querySelector('[data-testid="chord-diagram"] [data-target="true"]')).toBeNull();
  });

  it("opens all chord progressions in a dialog and applies the choice", () => {
    renderPage(null);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Alle Akkordfolgen" }));
    const dialog = within(screen.getByRole("dialog", { name: "Alle Akkordfolgen" }));
    expect(dialog.getByRole("heading", { name: "Dur" })).toBeInTheDocument();
    expect(dialog.getByRole("heading", { name: "Moll" })).toBeInTheDocument();
    expect(dialog.getAllByRole("button", { name: /Öffnen/ })).toHaveLength(30);
    expect(dialog.getByRole("heading", { name: "Eigene Akkordfolge" })).toBeInTheDocument();
    expect(dialog.getByLabelText("Text")).toBeInTheDocument();
    expect(dialog.getByRole("combobox", { name: "Grundton" })).toBeInTheDocument();
    expect(dialog.getByRole("group", { name: "Modus" })).toBeInTheDocument();
    expect(dialog.queryByLabelText("BPM")).toBeNull();
    expect(dialog.queryByRole("combobox", { name: "Takte" })).toBeNull();
    expect(dialog.getByRole("button", { name: /Platzhalter 1/ })).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: /Platzhalter 4/ })).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Akkord 4 löschen" }));
    fireEvent.click(dialog.getByRole("button", { name: "Akkord 3 löschen" }));
    fireEvent.click(dialog.getByRole("button", { name: /Platzhalter 1/ }));
    const first = within(screen.getByRole("dialog", { name: "Akkord wählen" }));
    expect(first.getByRole("button", { name: "Eigene" })).toBeInTheDocument();
    expect(first.getByRole("button", { name: "Dur" })).toBeInTheDocument();
    expect(first.getByRole("button", { name: "Akkordtyp Dur" })).toBeInTheDocument();
    expect(first.getByRole("button", { name: "Moll" })).toBeInTheDocument();
    expect(first.getByRole("button", { name: "Spezial" })).toBeInTheDocument();
    expect(first.getByRole("button", { name: "sus" })).toBeInTheDocument();
    expect(first.getByRole("button", { name: "dim" })).toBeInTheDocument();
    expect(first.getByRole("button", { name: "7" })).toBeInTheDocument();
    expect(first.getByRole("button", { name: "add9" })).toBeInTheDocument();
    expect(first.getByRole("combobox", { name: "Dauer" })).toHaveValue("4");
    expect(first.getByRole("combobox", { name: "Lage" })).toHaveDisplayValue(/Offen/);
    fireEvent.click(first.getByRole("button", { name: "Übernehmen" }));
    fireEvent.click(dialog.getByRole("button", { name: /Platzhalter 2/ }));
    const second = within(screen.getByRole("dialog", { name: "Akkord wählen" }));
    fireEvent.change(second.getByRole("combobox", { name: "Grundton" }), { target: { value: "7" } });
    fireEvent.click(second.getByRole("button", { name: "Übernehmen" }));
    fireEvent.click(dialog.getByRole("button", { name: "Übungen öffnen" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("combobox", { name: "Wähle eine Akkordfolge" })).toHaveTextContent(
      "C – G",
    );
    expect(screen.queryByRole("group", { name: "Variante" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Basis" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Aufgepeppt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Profi" })).toBeNull();
    fireEvent.change(params().getByRole("combobox", { name: "Tonart" }), {
      target: { value: "D" },
    });
    expect(screen.getByRole("combobox", { name: "Wähle eine Akkordfolge" })).toHaveTextContent(
      "D – A",
    );
  });

  it("opens the shared sequence builder from the chords tab", () => {
    const section = renderPage();
    fireEvent.click(section("Akkorde"));
    fireEvent.click(screen.getByRole("button", { name: "Akkordfolge bauen" }));
    const dialog = within(screen.getByRole("dialog", { name: "Akkordfolge bauen" }));
    expect(dialog.getByRole("button", { name: /Platzhalter 1/ })).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Akkord 1 löschen" })).toBeInTheDocument();
    expect(dialog.getByRole("combobox", { name: "Taktart" })).toHaveValue("4/4");
    expect(dialog.getByText(/Die Taktzahl folgt der Dauer/)).toBeInTheDocument();
  });

  it("edits and deletes a saved chord progression", async () => {
    localStorage.setItem(
      "gitarhub.savedProgressions.guest",
      JSON.stringify([
        {
          id: "saved-1",
          title: "Meine Folge",
          content: SEED_PROGRESSIONS[0]!.content,
          keyId: "Am",
          createdAt: "2026-12-30T00:00:00.000Z",
        },
      ]),
    );
    renderPage(null);
    fireEvent.click(screen.getByRole("button", { name: "Alle Akkordfolgen" }));
    const dialog = within(screen.getByRole("dialog", { name: "Alle Akkordfolgen" }));
    await waitFor(() => {
      expect(dialog.getByText("Meine Folge")).toBeInTheDocument();
    });
    fireEvent.click(dialog.getByRole("button", { name: "Bearbeiten" }));
    const edit = within(screen.getByRole("dialog", { name: "Akkordfolge bearbeiten" }));
    fireEvent.change(edit.getByLabelText("Text"), { target: { value: "Neue Folge" } });
    fireEvent.click(edit.getByRole("button", { name: "Speichern" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Akkordfolge bearbeiten" })).toBeNull();
      expect(screen.getByText("Neue Folge")).toBeInTheDocument();
    });
    const again = within(screen.getByRole("dialog", { name: "Alle Akkordfolgen" }));
    fireEvent.click(again.getByRole("button", { name: "Löschen" }));
    const confirm = within(screen.getByRole("dialog", { name: "Akkordfolge löschen" }));
    fireEvent.click(confirm.getByRole("button", { name: "Löschen" }));
    await waitFor(() => {
      expect(screen.queryByText("Neue Folge")).toBeNull();
    });
  });
});
