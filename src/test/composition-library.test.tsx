import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompositionPage } from "@/components/music/CompositionPage";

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
    signedIn: false,
    showSpecialModes: false,
    profileGuitar: "western",
  }),
}));

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  localStorage.clear();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["auth-user"], null);
  client.setQueryData(["profile", "optional"], null);
  render(
    <QueryClientProvider client={client}>
      <CompositionPage />
    </QueryClientProvider>,
  );
}

describe("composition library", () => {
  it("autosaves a named draft and stores it with the save button", async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Abendlick" } });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Entwurf automatisch gespeichert"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(screen.getByText("Abendlick")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Öffnen" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anderer Name" } });
    fireEvent.click(screen.getByRole("button", { name: "Öffnen" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Abendlick");
  });

  it("opens a saved solo, chord and keeps every library open button working", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Solo" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Abendsolo" } });
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    fireEvent.click(screen.getByRole("button", { name: "Akkord" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "C Griff" } });
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Neu" } });
    const openButtons = screen.getAllByRole("button", { name: "Öffnen" });
    expect(openButtons).toHaveLength(2);
    fireEvent.click(openButtons[1]!);
    expect(screen.getByLabelText("Name")).toHaveValue("Abendsolo");
    fireEvent.click(screen.getAllByRole("button", { name: "Öffnen" })[0]!);
    expect(screen.getByLabelText("Name")).toHaveValue("C Griff");
  });

  it("builds a chord sequence in the shared composition builder", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Akkordfolge" }));
    expect(screen.getByRole("button", { name: /Platzhalter 1/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Platzhalter hinzufügen" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Taktart" })).toBeInTheDocument();
  });

  it("opens a saved chord sequence from the library", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Akkordfolge" }));
    fireEvent.change(screen.getByLabelText("Text"), { target: { value: "Meine Folge" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Taktart" }), { target: { value: "6/8" } });
    fireEvent.click(screen.getByRole("button", { name: "Akkord 4 löschen" }));
    fireEvent.click(screen.getByRole("button", { name: "Akkord 3 löschen" }));
    fireEvent.click(screen.getByRole("button", { name: /Platzhalter 1/ }));
    fireEvent.click(screen.getByRole("button", { name: "Übernehmen" }));
    fireEvent.click(screen.getByRole("button", { name: /Platzhalter 2/ }));
    fireEvent.click(screen.getByRole("button", { name: "Übernehmen" }));
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => expect(screen.getByText("Meine Folge")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Text"), { target: { value: "Andere Folge" } });
    fireEvent.click(screen.getByRole("button", { name: "Öffnen" }));
    expect(screen.getByLabelText("Text")).toHaveValue("Meine Folge");
    expect(screen.getByRole("combobox", { name: "Taktart" })).toHaveValue("6/8");
  });

  it("lets the chord builder choose root, power, sus, add and sevenths", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Akkord" }));
    expect(screen.getByRole("combobox", { name: "Grundton" })).toBeInTheDocument();
    const quality = screen.getByRole("combobox", { name: "Akkordtyp" });
    expect(quality).toBeInTheDocument();
    fireEvent.change(quality, { target: { value: "5" } });
    expect(quality).toHaveValue("5");
    fireEvent.change(quality, { target: { value: "sus4" } });
    expect(quality).toHaveValue("sus4");
    fireEvent.change(quality, { target: { value: "add9" } });
    expect(quality).toHaveValue("add9");
    fireEvent.change(quality, { target: { value: "7" } });
    expect(quality).toHaveValue("7");
    expect(screen.queryByRole("button", { name: "Neu" })).toBeNull();
    expect(screen.queryByText("Individuelle Akkordfolge")).toBeNull();
    expect(screen.queryByLabelText("BPM")).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Takte" })).toBeNull();
    expect(screen.getByLabelText("Griffbrett des Akkordbuilders")).toBeInTheDocument();
  });

  it("opens a saved item from the composition search id", async () => {
    const { saveComposition } = await import("@/lib/saved-compositions");
    const { emptyLickContent } = await import("@/music/core/builder");
    const saved = saveComposition("guest", {
      kind: "lick",
      title: "Suchlick",
      lick: emptyLickContent("lick"),
    });
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["auth-user"], null);
    client.setQueryData(["profile", "optional"], null);
    render(
      <QueryClientProvider client={client}>
        <CompositionPage search={{ art: "lick", id: saved.id }} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Suchlick"));
  });
});
