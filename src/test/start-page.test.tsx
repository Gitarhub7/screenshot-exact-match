import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { StartPage } from "@/components/music/StartPage";
import { bundledExercises } from "@/lib/bundled-exercises";
import { bundledTemplates } from "@/lib/bundled-templates";
import { startTrialExercises } from "@/lib/start-exercises";
import { rankExercises } from "@/lib/exercises";
import type { PlaybackOptions } from "@/music/audio/engine";

const navigate = vi.fn();
const startPlayback = vi.hoisted(() =>
  vi.fn(async (_options: PlaybackOptions) => ({ stop: vi.fn() })),
);
const unlockAudio = vi.hoisted(() => vi.fn());

vi.mock("@/lib/data", () => ({
  authUserQuery: { queryKey: ["auth-user"], queryFn: async () => null },
  optionalProfileQuery: { queryKey: ["profile", "optional"], queryFn: async () => null },
  templatesQuery: { queryKey: ["templates"], queryFn: async () => [] },
  exercisesQuery: { queryKey: ["exercises"], queryFn: async () => [] },
}));
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/music/audio/engine", async (original) => ({
  ...(await original<typeof import("@/music/audio/engine")>()),
  audioSupported: () => true,
  unlockAudio,
  startPlayback,
}));

afterEach(() => {
  cleanup();
  navigate.mockReset();
  startPlayback.mockClear();
  unlockAudio.mockClear();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function renderStart() {
  vi.stubGlobal("AudioContext", class {});
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["templates"], bundledTemplates());
  client.setQueryData(["exercises"], bundledExercises());
  render(
    <QueryClientProvider client={client}>
      <Suspense fallback={null}>
        <StartPage />
      </Suspense>
    </QueryClientProvider>,
  );
}

function trialCard(name: string) {
  return screen.getByRole("heading", { name }).closest("li")!;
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

describe("guest homepage", { timeout: 20000 }, () => {
  it("shows the playable A-minor start with three trials and no fake proof", async () => {
    renderStart();
    const headline = screen.getByRole("heading", {
      level: 1,
      name: "Verstehe das Griffbrett. Spiele frei.",
    });
    expect(within(headline).getByText("Spiele frei.")).toHaveClass("text-primary");
    expect(screen.queryByText(/Du kennst die Akkorde/)).toBeNull();
    expect(
      screen.getByText(
        "Entdecke, welche Töne zu einer Akkordfolge passen, wie du daraus Phrasen entwickelst und Schritt für Schritt frei improvisierst.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Für fortgeschrittene Gitarristen")).toBeInTheDocument();
    expect(screen.getByText("Am – F – C – G")).toBeInTheDocument();
    expect(screen.getByTestId("bpm")).toHaveTextContent("100");
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toHaveTextContent("Start");
    expect(screen.queryByRole("combobox", { name: "Taktart" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Metronom" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Beat" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Akkorde" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Metronom" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Beat" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Akkorde" })).toBeNull();
    expect(screen.getByTestId("mini-player").className).toMatch(/left-1\/2/);
    expect(screen.getByTestId("mini-player").className).toMatch(/-translate-x-1\/2/);
    expect(screen.getByTestId("practice-player")).toBeInTheDocument();
    expect(
      screen.getByText("A-Moll · 100 BPM · Taktart 4/4 · mit Akkordbegleitung"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("fretboard")).toHaveClass("fretboard-stage-hero");
    expect(screen.getAllByTestId("fret-marker").length).toBeGreaterThan(0);
    expect(screen.getAllByTestId("chord-diagram").length).toBeGreaterThan(0);
    expect(screen.getByTestId("tab")).toBeInTheDocument();
    expect(screen.getByText("Aktuell")).toBeInTheDocument();
    expect(screen.getByText("Als Nächstes")).toBeInTheDocument();
    expect(screen.getByText("Fortschritt 0/3")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Grundton" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Terz" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Drei Töne" })).toBeInTheDocument();
    expect(screen.getByText("Triff den Grundton.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Weitere Übungen" })).toBeInTheDocument();
    expect(screen.queryByText(/testimonial|kundenstimmen|nutzer weltweit/i)).toBeNull();
    await waitFor(() => {
      expect(screen.getByText("Triff den Grundton.")).toBeInTheDocument();
    });
  });

  it("hides Lick and Solo tabs and marks each chord diagram with its own target tone", async () => {
    renderStart();
    expect(screen.queryByRole("group", { name: "Tab-Inhalt" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Übungstab" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Lick" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Solo" })).toBeNull();
    expect(screen.getByTestId("tab")).toBeInTheDocument();
    await waitFor(() => {
      expect(diagramTargetNotes()).toEqual({ Am: ["A"], F: ["F"], C: ["C"], G: ["G"] });
    });
    fireEvent.click(within(trialCard("Terz")).getByRole("button", { name: "Übung starten" }));
    expect(diagramTargetNotes()).toEqual({ Am: ["C"], F: ["A"], C: ["E"], G: ["B"] });
    fireEvent.click(within(trialCard("Drei Töne")).getByRole("button", { name: "Übung starten" }));
    expect(document.querySelector('[data-testid="chord-diagram"] [data-target="true"]')).toBeNull();
    expect(screen.queryByRole("button", { name: "Lick" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Solo" })).toBeNull();
  });

  it("explains the concept below the trials in the intended order", () => {
    renderStart();
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      "A-Moll Akkordfolge auf dem Griffbrett",
      "Drei Übungen zum Ausprobieren",
      "Du kannst Songs spielen. Aber was spielst du, wenn du selbst entscheiden musst?",
      "Improvisieren ist kein Zufall.",
      "In vier Schritten zum freien Spiel",
      "Was du lernst",
      "Griffbrett verstehen statt Muster verschieben",
      "Häufige Fragen",
      "Hör auf, nur nachzuspielen. Fang an, selbst Musik zu machen.",
    ]);

    const problem = screen.getByRole("region", { name: /^Du kannst Songs spielen/ });
    const questions = within(problem).getAllByRole("listitem");
    expect(questions.length).toBeGreaterThan(2);
    for (const question of questions) expect(question.textContent).toMatch(/\?$/);

    const steps = within(screen.getByRole("region", { name: /^In vier Schritten/ }));
    expect(
      steps.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["Verstehen", "Anwenden", "Entwickeln", "Frei spielen"]);
    for (const number of ["01", "02", "03", "04"]) {
      expect(steps.getByText(number)).toBeInTheDocument();
    }

    const topics = within(screen.getByRole("region", { name: "Was du lernst" }));
    expect(
      topics.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual([
      "Zielton",
      "Intervalle und Tonleitern",
      "Phrasierung",
      "Licks",
      "Arpeggios",
      "Solos",
      "Akkorde aufpeppen",
    ]);

    const faq = screen.getByRole("region", { name: "Häufige Fragen" });
    const entries = [...faq.querySelectorAll("details")];
    expect(entries.map((entry) => entry.querySelector("summary")?.textContent)).toEqual([
      "Für wen ist Gitarhub?",
      "Brauche ich einen Login?",
      "Funktioniert Gitarhub mit Westerngitarre und E-Gitarre?",
      "In welchen Tonarten kann ich üben?",
      "Gibt es Backing Tracks?",
      "Kann ich Gitarhub kostenlos testen?",
    ]);
    for (const entry of entries) expect(entry.querySelector("p")?.textContent).toBeTruthy();
  });

  it.each(["Jetzt kostenlos üben", "Gitarhub jetzt ausprobieren"])(
    "moves from %s to the free trial",
    (name) => {
      renderStart();
      const link = screen.getByRole("link", { name });
      const practice = screen.getByRole("region", {
        name: "A-Moll Akkordfolge auf dem Griffbrett",
      });
      const scroll = vi.fn();
      practice.scrollIntoView = scroll;
      expect(link).toHaveAttribute("href", `#${practice.id}`);
      fireEvent.click(link);
      expect(scroll).toHaveBeenCalled();
      expect(practice).toHaveFocus();
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it("shows how the roles of notes change with the chord", () => {
    renderStart();
    const chords = within(screen.getByRole("group", { name: "Akkord im Beispiel" }));
    expect(chords.getByRole("button", { name: "Am" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("img", { name: /Akkordtöne von Am: A \(Grundton\)/ })).toBeVisible();
    expect(screen.getAllByTestId("example-marker")[0]).toHaveTextContent(/^1$/);

    fireEvent.click(chords.getByRole("button", { name: "F" }));
    expect(chords.getByRole("button", { name: "F" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByTestId("example-marker")[0]).toHaveTextContent(/^3$/);
    // B over F is an augmented fourth.
    expect(screen.getAllByTestId("example-marker").map((m) => m.textContent)).toContain("#4");

    fireEvent.click(screen.getByRole("button", { name: "Töne" }));
    expect(screen.getAllByTestId("example-marker")[0]).toHaveTextContent(/^A$/);
  });

  it("shows one short overlay sentence at a time in alternating corners", async () => {
    renderStart();
    expect(screen.queryByTestId("trial-overlay")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(startPlayback).toHaveBeenCalledTimes(1));
    const playback = startPlayback.mock.calls[0]?.[0];
    expect(playback?.onBeat).toBeTypeOf("function");

    act(() => playback?.onBeat?.(-3));
    const overlay = await screen.findByTestId("trial-overlay");
    expect(overlay).toHaveAttribute("data-step", "0");
    expect(overlay).toHaveAttribute("data-position", "nw");
    expect(overlay).toHaveTextContent("Triff den Grundton.");
    expect(overlay.querySelector("ol")).toBeNull();
    expect(overlay).not.toHaveTextContent("Wechsle die Oktave.");
    const box = overlay.querySelector("p");
    expect(box).toHaveClass("h-14", "w-44", "overflow-hidden");

    act(() => playback?.onBeat?.(6));
    await waitFor(() => {
      expect(screen.getByTestId("trial-overlay")).toHaveAttribute("data-step", "1");
    });
    expect(screen.getByTestId("trial-overlay")).toHaveAttribute("data-position", "se");
    expect(screen.getByTestId("trial-overlay")).toHaveTextContent("Wechsle die Oktave.");
    expect(screen.getByTestId("trial-overlay").querySelector("p")).toHaveClass("h-14", "w-44");

    act(() => playback?.onBeat?.(12));
    await waitFor(() => {
      expect(screen.getByTestId("trial-overlay")).toHaveAttribute("data-step", "2");
    });
    expect(screen.getByTestId("trial-overlay")).toHaveAttribute("data-position", "ne");
    expect(screen.getByTestId("trial-overlay")).toHaveTextContent("Vom Halbton darunter.");

    fireEvent.click(screen.getByRole("button", { name: "Stopp" }));
    await waitFor(() => {
      expect(screen.queryByTestId("trial-overlay")).toBeNull();
    });
  });

  it("sends Weitere Übungen to email signup", () => {
    renderStart();
    fireEvent.click(screen.getByRole("button", { name: "Weitere Übungen" }));
    expect(navigate).toHaveBeenCalledWith({
      to: "/auth",
      search: { mode: "signup", next: "/" },
    });
  });

  it("opens signup after the third trial is checked off", async () => {
    renderStart();
    const trials = startTrialExercises(rankExercises(bundledExercises()));
    const labels = ["Grundton", "Terz", "Drei Töne"] as const;

    for (const [index, exercise] of trials.entries()) {
      const card = trialCard(labels[index]!);
      const start = within(card).queryByRole("button", { name: "Übung starten" });
      if (start) fireEvent.click(start);
      for (const step of exercise.steps) {
        fireEvent.click(within(card).getByLabelText(step));
      }
      fireEvent.click(within(card).getByRole("button", { name: "Übung abhaken" }));
      await waitFor(() => {
        expect(within(card).getByText("Geschafft")).toBeInTheDocument();
      });
    }

    await waitFor(() => {
      expect(screen.getByText("Fortschritt 3/3")).toBeInTheDocument();
      expect(navigate).toHaveBeenCalledWith({
        to: "/auth",
        search: { mode: "signup", next: "/" },
      });
    });
  });
});
