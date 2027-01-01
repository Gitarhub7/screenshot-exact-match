import { Suspense, type ComponentType, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminBuilderQuery, adminProgressionsQuery, saveBuilder } from "@/lib/admin/api";
import { type BuilderForm, emptyBuilderForm } from "@/lib/admin/builder";
import {
  exerciseForm,
  linkedBuilderId,
  mergeBundledExercises,
  progressionsFromRows,
  rulesContent,
} from "@/lib/admin/model";
import { exerciseBuilder, linkableBuilderTypes } from "@/lib/builder-practice";
import {
  bundledTemplates,
  mergeBundledBuilderTemplates,
  mergeBundledProgressions,
  mergeBundledTemplates,
} from "@/lib/bundled-templates";
import type { ManagedTemplate } from "@/lib/template-status";
import { Route } from "@/routes/_authenticated/admin";

const db = vi.hoisted(() => ({
  rows: [] as { type: string }[],
  /** Simulates a source that ignores the type filter. */
  ignoreFilter: false,
  filters: [] as string[][],
}));

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="/dashboard">{children}</a>,
}));

vi.mock("@/lib/data", () => {
  const profile = async () => ({ id: "u1", is_admin: true });
  return {
    errorMessage: (error: Error) => error.message,
    profileQuery: { queryKey: ["profile"], queryFn: profile },
    optionalProfileQuery: { queryKey: ["profile", "optional"], queryFn: profile },
    authUserQuery: { queryKey: ["auth-user"], queryFn: async () => ({ id: "u1" }) },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      let rows = table === "templates" ? db.rows : [];
      const only = (types: string[]) => {
        db.filters.push(types);
        if (!db.ignoreFilter) rows = rows.filter((row) => types.includes(row.type));
        return query;
      };
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        eq: (_column: string, type: string) => only([type]),
        in: (_column: string, types: string[]) => only(types),
        then: (resolve: (value: unknown) => unknown) => resolve({ data: rows, error: null }),
      };
      return query;
    },
  },
}));

const AdminPage = Route.options.component as ComponentType;
const catalog = bundledTemplates();
const OTHER_TYPES = ["lick", "solo", "chord", "phrasing", "target_note"];
const LICK = "00000000-0000-4000-8000-000000000104";
const CHORD = "00000000-0000-4000-8000-000000000501";

const load = () => new QueryClient();
const activePanel = () =>
  within(document.querySelector<HTMLElement>('[role="tabpanel"][data-state="active"]')!);

beforeEach(() => {
  db.rows = catalog;
  db.ignoreFilter = false;
  db.filters = [];
});
afterEach(cleanup);

describe("admin template lists", () => {
  it.each([
    ["a full table", false, true],
    ["an empty table", false, false],
    ["unfiltered rows", true, true],
  ])("lists only valid progressions from %s", async (_name, ignoreFilter, filled) => {
    db.ignoreFilter = ignoreFilter;
    db.rows = filled ? catalog : [];
    const { items } = await load().fetchQuery(adminProgressionsQuery);
    expect(db.filters).toEqual([["progression"]]);
    expect(items).toHaveLength(30);
    expect(items.filter((item) => item.issues.length > 0)).toEqual([]);
    expect(items.map((item) => item.title)).not.toContain("C-Dur offen");
  });

  it("never validates other template types as progressions", () => {
    const others = catalog.filter((row) => OTHER_TYPES.includes(row.type));
    expect(new Set(others.map((row) => row.type))).toEqual(new Set(OTHER_TYPES));
    expect(progressionsFromRows(others)).toEqual([]);

    const broken: ManagedTemplate = { ...catalog[0]!, content: { mode: "major" } };
    expect(progressionsFromRows([...others, broken])[0]?.issues).toEqual([
      "Die Akkordliste fehlt.",
    ]);
  });

  it("keeps builder tabs apart from progressions and exercises", async () => {
    db.ignoreFilter = true;
    const { items } = await load().fetchQuery(adminBuilderQuery);
    expect(items).toHaveLength(12);
    expect(new Set(items.map((item) => item.type))).toEqual(new Set(["lick", "solo", "chord"]));
    expect(items.map((item) => item.title)).toContain("C-Dur offen");

    const form = { ...emptyBuilderForm(items), type: "phrasing" } as unknown as BuilderForm;
    await expect(saveBuilder(form, "draft")).rejects.toThrow(/nur Licks, Solos und Akkorde/);
  });

  it("merges each catalog separately and keeps both for practice", () => {
    const types = (rows: ManagedTemplate[]) => [...new Set(rows.map((row) => row.type))].sort();
    expect(types(mergeBundledProgressions(catalog))).toEqual(["progression"]);
    expect(types(mergeBundledBuilderTemplates(catalog))).toEqual(["chord", "lick", "solo"]);
    expect(mergeBundledTemplates([])).toHaveLength(42);
  });
});

describe("exercises and linked builder tabs", () => {
  const exercises = mergeBundledExercises([]);

  it("links only compatible builder tabs", () => {
    for (const item of exercises) {
      const id = linkedBuilderId(item);
      if (!id) continue;
      const row = catalog.find((template) => template.id === id)!;
      expect(linkableBuilderTypes(item.kind)).toContain(row.type);
    }
    expect(exerciseBuilder(catalog, "lick", LICK).offer).toBe("adapt");
    expect(exerciseBuilder(catalog, "chord_builder", CHORD).chord).not.toBeNull();
    expect(exerciseBuilder(catalog, "phrasing", LICK).offer).toBe("adapt");
    expect(exerciseBuilder(catalog, "phrasing", LICK).melody).not.toBeNull();
    expect(exerciseBuilder(catalog, "lick", CHORD).offer).toBe("plan");
  });

  it("stores a reference only and drops links on kinds without builder tabs", () => {
    const lick = exercises.find((item) => item.kind === "lick")!;
    const content = rulesContent(
      exerciseForm({ ...lick, content: { bars: 1, templateId: LICK, events: [], beats: 4 } }),
    );
    expect(content["templateId"]).toBe(LICK);
    expect(content).not.toHaveProperty("events");
    expect(content).not.toHaveProperty("beats");

    const phrasing = exercises.find((item) => item.kind === "phrasing")!;
    const linked = { ...phrasing, content: { templateId: LICK } };
    expect(linkedBuilderId(linked)).toBe(LICK);
    expect(rulesContent(exerciseForm(linked))["templateId"]).toBe(LICK);

    const scale = exercises.find((item) => item.kind === "scale");
    if (scale) {
      const stray = { ...scale, content: { templateId: LICK } };
      expect(linkedBuilderId(stray)).toBeNull();
    }
  });
});

describe("admin page with real queries", { timeout: 30000 }, () => {
  it("shows C-Dur offen only in the builder and no invalid progressions", async () => {
    render(
      <QueryClientProvider client={load()}>
        <Suspense fallback={null}>
          <AdminPage />
        </Suspense>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("30 von 30 Akkordfolgen")).toBeInTheDocument();
    expect(screen.queryByText(/ungültige Inhalte/)).toBeNull();
    expect(activePanel().queryByText("C-Dur offen")).toBeNull();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Builder" }));
    const builder = activePanel();
    expect(builder.getByRole("heading", { name: "Gespeicherte Builder-Tabs" })).toBeInTheDocument();
    expect(await builder.findByText("C-Dur offen")).toBeInTheDocument();
    expect(builder.getByText("12 von 12 Builder-Tabs")).toBeInTheDocument();
    expect(builder.getAllByTestId("builder-tab-preview").length).toBeGreaterThan(0);
    expect(builder.getAllByTestId("tab").length).toBeGreaterThan(0);

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Übungen" }));
    const exercises = activePanel();
    expect(exercises.getByRole("heading", { name: "Übungsaufgaben" })).toBeInTheDocument();
    expect(exercises.queryByText(/C-Dur offen/)).toBeNull();

    fireEvent.click(
      exercises.getByRole("button", { name: "Bearbeiten: Dreiklang aus Intervallen bauen" }),
    );
    const link = within(exercises.getByRole("group", { name: "Verknüpfter Builder-Tab" }));
    expect(link.getByLabelText("Gespeicherter Builder-Tab")).toHaveValue(CHORD);
    const rules = within(exercises.getByRole("group", { name: "Regeln: Akkord bauen" }));
    expect(rules.queryByLabelText("Gespeicherter Builder-Tab")).toBeNull();
  });
});
