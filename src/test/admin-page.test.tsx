import { Suspense, type ComponentType, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/admin";

const state = vi.hoisted(() => ({
  admin: true,
  saveProgression: vi.fn(async () => {}),
  deleteProgression: vi.fn(async () => {}),
  setProgressionStatus: vi.fn(async () => {}),
  saveExercise: vi.fn(async () => {}),
}));

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="/dashboard">{children}</a>,
}));

vi.mock("@/lib/data", () => {
  const profile = async () => ({ id: "u1", is_admin: state.admin });
  return {
    profileQuery: { queryKey: ["profile"], queryFn: profile },
    optionalProfileQuery: { queryKey: ["profile", "optional"], queryFn: profile },
    authUserQuery: { queryKey: ["auth-user"], queryFn: async () => ({ id: "u1" }) },
    templatesQuery: { queryKey: ["templates"], queryFn: async () => [] },
  };
});

vi.mock("@/lib/admin/api", async () => {
  const model = await import("@/lib/admin/model");
  const { bundledTemplates } = await import("@/lib/bundled-templates");
  return {
    ADMIN_QUERY_KEY: ["admin"],
    adminErrorMessage: (error: Error) => error.message,
    adminProgressionsQuery: {
      queryKey: ["admin", "progressions"],
      queryFn: async () => ({
        writable: true,
        items: bundledTemplates()
          .filter((t) => t.type === "progression")
          .map((t) =>
            model.progressionFromRow(
              t.id === "00000000-0000-4000-8000-000000000005"
                ? { ...t, content: { mode: "major", chords: "kaputt" } }
                : t,
            ),
          ),
      }),
    },
    adminExercisesQuery: {
      queryKey: ["admin", "exercises"],
      queryFn: async () =>
        model.mergeBundledExercises([]).map((item) => ({ ...item, bundledOnly: false })),
    },
    adminBuilderQuery: {
      queryKey: ["admin", "builder"],
      queryFn: async () => ({ writable: true, items: [] }),
    },
    saveProgression: state.saveProgression,
    deleteProgression: state.deleteProgression,
    setProgressionStatus: state.setProgressionStatus,
    saveExercise: state.saveExercise,
    setExerciseStatus: vi.fn(),
    deleteExercise: vi.fn(),
  };
});

const AdminPage = Route.options.component as ComponentType;

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Suspense fallback={null}>
        <AdminPage />
      </Suspense>
    </QueryClientProvider>,
  );
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  state.admin = true;
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("admin page", { timeout: 30000 }, () => {
  it("shows a calm message to non-admins", async () => {
    state.admin = false;
    renderPage();
    expect(await screen.findByText("Dieser Bereich ist nicht verfügbar")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("reports invalid content and deletes only after confirmation", async () => {
    renderPage();
    expect(await screen.findByText("Die Akkordliste fehlt.")).toBeInTheDocument();
    click("Löschen: I – V – vi – IV");
    expect(state.deleteProgression).not.toHaveBeenCalled();
    click("Endgültig löschen");
    await waitFor(() => expect(state.deleteProgression).toHaveBeenCalledTimes(1));
  });

  it("validates, previews and saves a new progression", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Neue Akkordfolge" }));
    click("Veröffentlichen");
    expect(screen.getByText("Bitte prüfe diese Angaben:")).toBeInTheDocument();
    expect(state.saveProgression).not.toHaveBeenCalled();

    type("Titel", "Testfolge");
    click("Moll");
    type("Formel", "i, VI, III, VII");
    expect(screen.getByTestId("preview-basis")).toHaveTextContent("Am – F – C – G");
    type("Vorschau: Tonart", "4");
    expect(screen.getByTestId("preview-basis")).toHaveTextContent("Em – C – G – D");
    expect(screen.getAllByTestId("chord-diagram")).toHaveLength(4);
    click("Entwurf speichern");
    await waitFor(() =>
      expect(state.saveProgression).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Testfolge", mode: "minor" }),
        "draft",
      ),
    );
  });

  it("edits an existing exercise with a locked slug and creates slugs from the title", async () => {
    renderPage();
    fireEvent.mouseDown(await screen.findByRole("tab", { name: "Übungen" }));
    expect(await screen.findByText("94 von 94 Übungen")).toBeInTheDocument();
    click("Bearbeiten: Oktave finden");
    expect(screen.getByLabelText("Slug")).toBeDisabled();
    expect(screen.getByLabelText("Halbtöne")).toHaveValue("12");
    expect(screen.getByText(/Klicke die 8/)).toBeInTheDocument();
    click("Veröffentlichen");
    await waitFor(() => expect(state.saveExercise).toHaveBeenCalled());

    fireEvent.click(await screen.findByRole("button", { name: "Neue Übung" }));
    expect(screen.getByLabelText("Slug")).toBeDisabled();
    type("Titel", "Mein Akkord");
    expect(screen.getByLabelText("Slug")).toHaveValue("mein-akkord");
    type("Kategorie", "fretboard_chord");
    expect(screen.getByRole("button", { name: "Veröffentlichen" })).toBeInTheDocument();
  });

  it("opens the text editor for every page", { timeout: 60000 }, async () => {
    renderPage();
    fireEvent.mouseDown(await screen.findByRole("tab", { name: "Texte" }));
    expect(await screen.findByTestId("page-editor")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Seite" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Texte speichern" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Fett" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Unterstrichen" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Abschnitt hinzufügen" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Seite" }), { target: { value: "profil" } });
    expect(await screen.findByLabelText("title")).toBeInTheDocument();
  });

  it("opens the builder area for lick templates", async () => {
    renderPage();
    fireEvent.mouseDown(await screen.findByRole("tab", { name: "Builder" }));
    expect(await screen.findByRole("button", { name: "Lick anlegen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lick anlegen" }));
    expect(screen.getByLabelText("Griffbrett des Builders")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bild exportieren" })).toBeInTheDocument();
  });
});
