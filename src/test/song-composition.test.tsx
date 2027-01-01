import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompositionPage } from "@/components/music/CompositionPage";
import { emptyChordContent, emptyLickContent, setLickBars } from "@/music/core/builder";
import { saveComposition, writeCompositionDrafts } from "@/lib/saved-compositions";
import { emptyOwnDraft } from "@/lib/own-progression";
import { emptySongDraft } from "@/lib/song";
import { saveProgression } from "@/lib/saved-progressions";
import type { PlaybackOptions } from "@/music/audio/engine";

const startPlayback = vi.hoisted(() =>
  vi.fn(async (_options: PlaybackOptions) => ({ stop: vi.fn() })),
);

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
vi.mock("@/music/audio/engine", async (original) => ({
  ...(await original<typeof import("@/music/audio/engine")>()),
  audioSupported: () => true,
  unlockAudio: vi.fn(),
  startPlayback,
}));

afterEach(() => {
  cleanup();
  startPlayback.mockClear();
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

function seedLibrary() {
  saveComposition("guest", {
    kind: "riff",
    title: "Intro-Riff",
    lick: setLickBars(emptyLickContent("riff"), 2),
    repeats: 4,
  });
  saveComposition("guest", {
    kind: "lick",
    title: "Verse-Lick",
    lick: setLickBars(emptyLickContent("lick"), 4),
  });
  saveComposition("guest", {
    kind: "akkord",
    title: "Holzgriff",
    chord: { ...emptyChordContent(), typeLabel: "Klangholz" },
  });
  saveProgression("guest", {
    title: "Verse-Folge",
    keyId: "Am",
    content: {
      mode: "minor",
      own: true,
      originalKey: "Am",
      meter: "4/4",
      chords: [
        { root: "1", quality: "m", beats: 4, position: 0 },
        { root: "6", quality: "maj", beats: 4, position: 0 },
      ],
    },
  });
}

describe("riff and bar controls", () => {
  it("saves and reopens a riff with bars and repeats", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Riff" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Carry-Riff" } });
    fireEvent.click(screen.getByRole("button", { name: "2 Takte" }));
    fireEvent.change(screen.getByLabelText("Wiederholung"), { target: { value: "4" } });
    fireEvent.blur(screen.getByLabelText("Wiederholung"));
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(screen.getByText("Carry-Riff")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anders" } });
    fireEvent.click(screen.getByRole("button", { name: "Öffnen" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Carry-Riff");
    expect(screen.getByLabelText("Takte")).toHaveValue("2");
    expect(screen.getByLabelText("Wiederholung")).toHaveValue("4");
  });

  it("saves a lick with three bars and a solo with eight bars", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "3 Takte" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Drei-Takt-Lick" } });
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    fireEvent.click(screen.getByRole("button", { name: "Solo" }));
    fireEvent.change(screen.getByLabelText("Takte"), { target: { value: "8" } });
    fireEvent.blur(screen.getByLabelText("Takte"));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Acht-Takt-Solo" } });
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Öffnen" })[1]!);
    expect(screen.getByLabelText("Name")).toHaveValue("Drei-Takt-Lick");
    expect(screen.getByLabelText("Takte")).toHaveValue("3");
    fireEvent.click(screen.getAllByRole("button", { name: "Öffnen" })[0]!);
    expect(screen.getByLabelText("Name")).toHaveValue("Acht-Takt-Solo");
    expect(screen.getByLabelText("Takte")).toHaveValue("8");
  });

  it("grows the displayed bars when notes run past the chosen length", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "1 Takt" }));
    const marker = document.querySelector(
      `[data-testid="fret-marker"][data-string="5"][data-fret="5"]`,
    );
    expect(marker).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Dauer" }), { target: { value: "4" } });
    fireEvent.click(marker!);
    fireEvent.click(marker!);
    fireEvent.click(marker!);
    fireEvent.click(marker!);
    expect((screen.getByLabelText("Takte") as HTMLInputElement).value).not.toBe("1");
  });

  it("keeps notes when switching between 4/4 and 6/8", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "3 Takte" }));
    const before = screen.getAllByRole("listitem").length;
    fireEvent.change(screen.getByRole("combobox", { name: "Taktart" }), { target: { value: "6/8" } });
    expect(screen.getAllByRole("listitem").length).toBe(before);
    fireEvent.change(screen.getByRole("combobox", { name: "Taktart" }), { target: { value: "4/4" } });
    expect(screen.getByLabelText("Takte")).toHaveValue("3");
  });

  it("loads an older library item that has no riff or song fields", async () => {
    localStorage.setItem(
      "gitarhub.savedCompositions.guest",
      JSON.stringify([
        {
          id: "old-lick",
          kind: "lick",
          title: "Altes Lick",
          lick: emptyLickContent("lick"),
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ]),
    );
    writeCompositionDrafts("guest", {
      lick: { title: "Eigenes Lick", content: emptyLickContent("lick") },
      riff: { title: "Eigenes Riff", content: emptyLickContent("riff"), repeats: 1 },
      solo: { title: "Eigenes Solo", content: emptyLickContent("solo") },
      akkord: { title: "Eigener Akkord", content: emptyChordContent() },
      folge: { title: "Eigene Akkordfolge", draft: emptyOwnDraft() },
      song: emptySongDraft(),
    });
    renderPage();
    await waitFor(() => expect(screen.getByText("Altes Lick")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Öffnen" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Altes Lick");
  });
});

describe("song composition", () => {
  it("builds a song with intro riff and verse accompaniment plus lick", async () => {
    seedLibrary();
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Song" }));
    expect(screen.getByText("Spur aus der Bibliothek wählen")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Spur hinzufügen in Abschnitt 1" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Intro-Riff" }));
    expect(screen.getByText(/Riff · Intro-Riff/)).toBeInTheDocument();
    expect(screen.queryByText("Spur aus der Bibliothek wählen")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Abschnitt hinzufügen" }));
    fireEvent.change(screen.getByLabelText("Abschnittsname 2"), { target: { value: "Verse" } });
    expect(screen.getByText("Spur aus der Bibliothek wählen")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Spur hinzufügen in Abschnitt 2" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: "Verse-Folge" })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Verse-Folge" }));
    expect(screen.queryByText("Spur aus der Bibliothek wählen")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Spur hinzufügen in Abschnitt 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Verse-Lick" }));
    expect(screen.getByText(/Akkordfolge · Verse-Folge/)).toBeInTheDocument();
    expect(screen.getByText(/Lick · Verse-Lick/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Strumming 2"), { target: { value: "↓ ↑ ×" } });
    fireEvent.click(screen.getByRole("button", { name: "Dynamik leise 2" }));
    fireEvent.change(screen.getByLabelText("Notiz 2"), { target: { value: "erste Zeile" } });
    fireEvent.change(screen.getByLabelText("Abschnittswiederholung 2"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Spur 1 Wiederholung in Abschnitt 2"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Abschnitt 2 kopieren" }));
    expect(screen.getByLabelText("Abschnittsname 3")).toHaveValue("Verse");
    fireEvent.click(screen.getByRole("button", { name: "Abschnitt 3 nach oben" }));
    fireEvent.click(screen.getByRole("button", { name: "Abschnitt 3 löschen" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Nachtfahrt" } });
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(screen.getByText("Nachtfahrt")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Anders" } });
    const songRow = screen.getByText("Nachtfahrt").closest("li");
    expect(songRow).toBeTruthy();
    fireEvent.click(within(songRow!).getByRole("button", { name: "Öffnen" }));
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Nachtfahrt"));
    expect(screen.getByText(/Riff · Intro-Riff/)).toBeInTheDocument();
    expect(screen.getByText(/Lick · Verse-Lick/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    await waitFor(() => expect(startPlayback).toHaveBeenCalled());
    const played = startPlayback.mock.calls[0]?.[0];
    expect(played?.loop).toBe(false);
    expect(played?.events.some((event) => event.instrument === "guitar")).toBe(true);
    expect(played?.events.every((event) => event.instrument === "guitar")).toBe(true);
    const createObjectURL = vi.fn(() => "blob:song");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { writable: true, value: createObjectURL });
    Object.defineProperty(URL, "revokeObjectURL", { writable: true, value: revokeObjectURL });
    fireEvent.click(screen.getByRole("button", { name: "Text exportieren" }));
    fireEvent.click(screen.getByRole("button", { name: "PDF exportieren" }));
    fireEvent.click(screen.getByRole("button", { name: "Bild exportieren" }));
    expect(createObjectURL).toHaveBeenCalled();
  }, 20000);

  it("asks for a track before saving an empty song", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Song" }));
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Wähle mindestens eine Spur in einem Abschnitt, bevor du den Song speicherst.",
    );
  });

  it("transposes the song key and keeps a free chord type name", async () => {
    seedLibrary();
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Song" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Holzgriff" })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Holzgriff" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Grundton" }), { target: { value: "4" } });
    expect(screen.getByRole("combobox", { name: "Grundton" })).toHaveValue("4");
    expect(screen.getByText(/E-Moll · 80 BPM/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Holzsong" } });
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    const saved = JSON.parse(localStorage.getItem("gitarhub.savedCompositions.guest") ?? "[]") as {
      song?: { sections: { tracks: { chord?: { typeLabel?: string } }[] }[] };
    }[];
    const song = saved.find((item) => item.song);
    expect(song?.song?.sections[0]?.tracks[0]?.chord?.typeLabel).toBe("Klangholz");
  });
});
