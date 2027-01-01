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
});
