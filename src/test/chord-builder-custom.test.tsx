import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChordDiagram, builderDiagramLabel } from "@/components/music/ChordDiagram";
import { CompositionPage } from "@/components/music/CompositionPage";
import { emptyChordContent } from "@/music/core/builder";
import { parseChordContent } from "@/music/core/content";
import { chordDisplayName, chordSpecSymbol, realizedChordSymbol } from "@/music/core/progression";
import { mustParseNote } from "@/music/core/theory";
import { chordFromSaved, chordSpecLabel, sequenceKey } from "@/lib/own-progression";
import { decodeProgression, encodeProgression } from "@/lib/workspace-params";
import { loadSavedCompositions, saveComposition } from "@/lib/saved-compositions";
import { realizeProgression } from "@/music/guitar/realize";
import { parseKeyId } from "@/music/core/theory";
import { voicingFromFrets } from "@/music/guitar/voicings";
import { pcAt } from "@/music/guitar/fretboard";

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

const D_ROOT = mustParseNote("D");
const D_EXAMPLE_FRETS = [null, 3, 2, 2, 2, 2] as (number | null)[];
const D_WITH_ROOTS_FRETS = [null, 5, 0, 2, 2, 2] as (number | null)[];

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

function diagramLabels(frets: (number | null)[], labels: "builder" | "notes" = "builder") {
  const voicing = voicingFromFrets(frets);
  if (!voicing) throw new Error("voicing");
  render(
    <ChordDiagram
      voicing={voicing}
      root={D_ROOT}
      quality="maj"
      name="D"
      naming="international"
      labels={labels}
    />,
  );
  return [...screen.getByTestId("chord-diagram").querySelectorAll("svg g text")].map(
    (node) => node.textContent ?? "",
  );
}

describe("composition chord builder labels", () => {
  it("labels the D example grip as intervals, never as A or F#", () => {
    expect(builderDiagramLabel(pcAt(1, 3), D_ROOT, "international")).toBe("b7");
    expect(builderDiagramLabel(pcAt(2, 2), D_ROOT, "international")).toBe("2");
    expect(builderDiagramLabel(pcAt(3, 2), D_ROOT, "international")).toBe("5");
    expect(builderDiagramLabel(pcAt(4, 2), D_ROOT, "international")).toBe("7");
    expect(builderDiagramLabel(pcAt(5, 2), D_ROOT, "international")).toBe("3");
    const labels = diagramLabels(D_EXAMPLE_FRETS);
    expect(labels).toEqual(["b7", "2", "5", "7", "3"]);
    expect(labels).not.toContain("A");
    expect(labels).not.toContain("F#");
  });

  it("shows the root and its octaves as the note name and every other tone as an interval", () => {
    expect(builderDiagramLabel(pcAt(1, 5), D_ROOT, "international")).toBe("D");
    expect(builderDiagramLabel(pcAt(2, 0), D_ROOT, "international")).toBe("D");
    const labels = diagramLabels(D_WITH_ROOTS_FRETS);
    expect(labels.filter((label) => label === "D")).toHaveLength(2);
    expect(labels).toEqual(["D", "D", "5", "7", "3"]);
    expect(labels.filter((label) => label !== "D").every((label) => !/^[A-G]/.test(label))).toBe(true);
  });

  it("keeps catalog note labels on the shared diagram outside the builder", () => {
    const labels = diagramLabels(D_EXAMPLE_FRETS, "notes");
    expect(labels).toContain("A");
    expect(labels).toContain("F#");
  });

  it("uses builder labels in the composition grip diagram", async () => {
    const { writeCompositionDrafts } = await import("@/lib/saved-compositions");
    const { emptyLickContent } = await import("@/music/core/builder");
    const { emptyOwnDraft } = await import("@/lib/own-progression");
    const { emptySongDraft } = await import("@/lib/song");
    writeCompositionDrafts("guest", {
      lick: { title: "Eigenes Lick", content: emptyLickContent("lick") },
      riff: { title: "Eigenes Riff", content: emptyLickContent("riff"), repeats: 1 },
      solo: { title: "Eigenes Solo", content: emptyLickContent("solo") },
      akkord: {
        title: "D Beispiel",
        content: {
          ...emptyChordContent(),
          originalKey: "D",
          typeLabel: "Klangholz",
          frets: D_EXAMPLE_FRETS,
        },
      },
      folge: { title: "Eigene Akkordfolge", draft: emptyOwnDraft() },
      song: emptySongDraft(),
    });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Akkord" }));
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("D Beispiel"));
    const labels = [...screen.getByTestId("chord-diagram").querySelectorAll("svg g text")].map(
      (node) => node.textContent ?? "",
    );
    expect(labels).toEqual(["b7", "2", "5", "7", "3"]);
    expect(screen.getByTestId("chord-diagram")).toHaveTextContent("D Klangholz");
  });
});

describe("custom chord type label", () => {
  it("saves a free type label, reopens it, and keeps it in an own sequence after transpose", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Akkord" }));
    expect(screen.queryByRole("combobox", { name: "Akkordtyp" })).toBeNull();
    const typeField = screen.getByRole("textbox", { name: "Akkordtyp" });
    fireEvent.change(screen.getByRole("combobox", { name: "Grundton" }), { target: { value: "2" } });
    fireEvent.change(typeField, { target: { value: "Klangholz" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Mein Griff" } });
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => expect(screen.getByText("Mein Griff")).toBeInTheDocument());

    const saved = loadSavedCompositions(undefined)[0];
    expect(saved?.chord?.typeLabel).toBe("Klangholz");
    expect(saved?.chord?.frets).toEqual(emptyChordContent().frets);
    expect(saved?.chord?.originalKey).toBe("D");

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anderer Name" } });
    fireEvent.click(screen.getByRole("button", { name: "Öffnen" }));
    expect(screen.getByRole("textbox", { name: "Akkordtyp" })).toHaveValue("Klangholz");
    expect(screen.getByTestId("chord-diagram")).toHaveTextContent("D Klangholz");

    fireEvent.click(screen.getByRole("button", { name: "Akkordfolge" }));
    fireEvent.click(screen.getByRole("button", { name: /Platzhalter 1/ }));
    fireEvent.click(screen.getByRole("button", { name: "Eigene" }));
    fireEvent.click(screen.getByRole("button", { name: /Mein Griff/ }));
    fireEvent.click(screen.getByRole("button", { name: "Übernehmen" }));
    expect(screen.getByRole("button", { name: "Akkord 1: D Klangholz" })).toBeInTheDocument();

    const key = sequenceKey(0, "major");
    const spec = chordFromSaved(saved!.chord!, key);
    expect(spec.typeLabel).toBe("Klangholz");
    expect(spec.frets).toEqual(saved!.chord!.frets);
    expect(chordSpecLabel(spec, key, "international")).toBe("D Klangholz");

    const content = {
      mode: "major" as const,
      own: true,
      originalKey: "C",
      chords: [
        spec,
        { root: "5" as const, quality: "maj" as const, beats: 4 as const, position: 0 },
      ],
    };
    const encoded = encodeProgression(content);
    expect(decodeProgression(encoded)?.chords[0]?.typeLabel).toBe("Klangholz");
    const inE = realizeProgression(content, parseKeyId("E")!, {
      variant: "basis",
      meter: "4/4",
      barsPerChord: 1,
      maxFret: 15,
      position: 0,
    });
    expect(inE.segments[0]?.resolved.root).toEqual(mustParseNote("F#"));
    expect(realizedChordSymbol(inE.segments[0]!.chord, inE.segments[0]!.resolved, "international")).toBe(
      "F# Klangholz",
    );
    expect(chordSpecSymbol(parseKeyId("E")!, spec, "international")).toBe("F# Klangholz");
    expect(inE.segments[0]?.voicing.frets).toEqual(
      saved!.chord!.frets.map((fret) => (fret === null ? null : fret + 4)),
    );
  });

  it("loads older saved chords without renaming them", async () => {
    const legacy = emptyChordContent();
    expect(legacy.typeLabel).toBeUndefined();
    const parsed = parseChordContent(legacy);
    expect(parsed).toEqual(legacy);
    saveComposition("guest", { kind: "akkord", title: "Alter C Griff", chord: legacy });
    const loaded = loadSavedCompositions(undefined)[0];
    expect(loaded?.title).toBe("Alter C Griff");
    expect(loaded?.chord?.quality).toBe("maj");
    expect(loaded?.chord?.typeLabel).toBeUndefined();
    expect(loaded?.chord?.frets).toEqual(legacy.frets);
    expect(chordDisplayName(mustParseNote("C"), "maj", "international")).toBe("C");
    const spec = chordFromSaved(loaded!.chord!, sequenceKey(0, "major"));
    expect(spec.typeLabel).toBeUndefined();
    expect(chordSpecLabel(spec, sequenceKey(0, "major"), "international")).toBe("C");

    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Akkord" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Öffnen" })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Öffnen" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Alter C Griff");
    expect(screen.getByRole("textbox", { name: "Akkordtyp" })).toHaveValue("");
    expect(screen.getByTestId("chord-diagram")).toHaveTextContent("C");
    expect(within(screen.getByTestId("chord-diagram")).queryByText("C Dur")).toBeNull();
  });
});
