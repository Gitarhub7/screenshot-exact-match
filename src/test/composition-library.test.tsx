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
vi.mock("@/lib/saved-progressions", () => ({
  loadSavedProgressions: async () => [],
  persistProgression: async (
    _user: string | undefined,
    item: { title: string; content: unknown; keyId: string },
  ) => ({
    ...item,
    id: "seq-1",
    createdAt: "2027-01-01T00:00:00.000Z",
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
    expect(screen.getByRole("button", { name: "Neu" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Akkordfolge verwenden" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Akkordfolge anlegen" })).toBeNull();
    expect(screen.getByLabelText("Griffbrett des Akkordbuilders")).toBeInTheDocument();
  });

  it("builds an individual sequence from the basis dropdown", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Akkord" }));
    fireEvent.click(screen.getByRole("button", { name: "Neu" }));
    expect(screen.getByText(/Tonart fest:/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Modus" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Takte" })).toBeInTheDocument();
    expect(screen.getByLabelText("BPM")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Tonart" })).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "Basis" }), { target: { value: "basis:4" } });
    fireEvent.click(screen.getByRole("button", { name: "Addieren" }));
    expect(screen.getByRole("button", { name: "G" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "C" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Basis" }), { target: { value: "basis:3" } });
    fireEvent.click(screen.getByRole("button", { name: "Ersetzen" }));
    expect(screen.getByRole("button", { name: "F" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Akkordfolge speichern" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Akkordfolge gespeichert"),
    );
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(screen.getByRole("status")).toHaveTextContent("Akkordfolge gespeichert");
    expect(screen.getByRole("link", { name: "Übungen öffnen" })).toHaveAttribute(
      "href",
      expect.stringContaining("k=C"),
    );
  });
});
