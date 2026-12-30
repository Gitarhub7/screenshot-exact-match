import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BuilderAdmin } from "@/components/admin/BuilderAdmin";

vi.mock("@/lib/scan/ai.functions", () => ({
  getAiScanStatus: async () => ({
    available: false,
    reason: "Kein API-Schlüssel gesetzt. Es läuft nur die lokale Heuristik.",
  }),
  scanWithAi: async () => {
    throw new Error("KI darf ohne Schlüssel nicht laufen.");
  },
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

vi.mock("@/hooks/use-guitar", () => ({
  useGuitar: () => ({ maxFret: 15, naming: "international", guitarType: "western" }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("admin tab scanner", () => {
  it("shows the license hint, reads pasted tab text and opens the builder preview", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BuilderAdmin />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Gespeicherte Builder-Tabs" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Screenshot scannen" }));
    expect(screen.getByText(/nur eigene oder lizenzierte Vorlagen/i)).toBeInTheDocument();
    expect(await screen.findByText(/Kein API-Schlüssel gesetzt/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "KI-Erkennung" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Tab- oder Akkordtext"), {
      target: {
        value: `e|--5--7--8--|
B|-----------|
G|-----------|
D|-----------|
A|-----------|
E|-----------|`,
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lokal erkennen" }));
    expect(await screen.findByText(/Töne aus dem Tab-Text gelesen/)).toBeInTheDocument();
    expect(screen.getByText(/Unsichere Angaben/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Im Builder prüfen" }));
    expect(await screen.findByText(/Scan prüfen:/)).toBeInTheDocument();
    expect(screen.getByDisplayValue("Gescanntes Lick")).toBeInTheDocument();
    expect(screen.getByText("Vorschau")).toBeInTheDocument();
  });

  it("does not open a filled builder when nothing was recognized", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BuilderAdmin />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("button", { name: "Screenshot scannen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Screenshot scannen" }));
    fireEvent.change(screen.getByLabelText("Tab- oder Akkordtext"), {
      target: { value: "kein musikalischer Inhalt" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lokal erkennen" }));
    expect(await screen.findByText(/nichts übernommen/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Im Builder prüfen" })).toBeNull();
  });
});
