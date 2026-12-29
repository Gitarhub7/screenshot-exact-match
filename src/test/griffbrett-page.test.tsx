import type { ComponentType } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/_authenticated/griffbrett";

vi.mock("@/lib/data", async () => {
  const { bundledExercises } = await import("@/lib/bundled-exercises");
  return {
    authUserQuery: { queryKey: ["auth-user"], queryFn: async () => ({ id: "test-user" }) },
    optionalProfileQuery: { queryKey: ["profile", "optional"], queryFn: async () => null },
    exercisesQuery: { queryKey: ["exercises"], queryFn: async () => bundledExercises() },
  };
});

const FretboardPage = Route.options.component as ComponentType;

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FretboardPage />
    </QueryClientProvider>,
  );
  const modeSwitch = screen.getByRole("group", { name: "Ansicht" });
  return {
    modeSwitch,
    params: within(screen.getByTestId("constraints")),
    scales: within(modeSwitch).getByRole("button", { name: "Skalen" }),
    chords: within(modeSwitch).getByRole("button", { name: "Akkorde" }),
  };
}

afterEach(cleanup);

describe("Griffbrett page mode switch", () => {
  it("sits beside the heading and outside the parameter box", () => {
    const { modeSwitch, params } = renderPage();
    const heading = screen.getByRole("heading", { level: 1, name: "Griffbrett" });

    expect(heading.nextElementSibling).toBe(modeSwitch);
    expect(params.queryByRole("button")).toBeNull();
    for (const name of ["Grundton", "Tonleiter", "Lage"]) {
      expect(params.getByRole("combobox", { name })).toBeInTheDocument();
    }
  });

  it("switches between scales and chords", () => {
    const { params, scales, chords } = renderPage();
    expect(scales).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(chords);
    expect(chords).toHaveAttribute("aria-pressed", "true");
    expect(params.getByRole("combobox", { name: "Akkordtyp" })).toBeInTheDocument();
    expect(params.queryByRole("combobox", { name: "Tonleiter" })).toBeNull();

    fireEvent.click(scales);
    expect(scales).toHaveAttribute("aria-pressed", "true");
    expect(params.getByRole("combobox", { name: "Tonleiter" })).toBeInTheDocument();
  });

  it("stays locked while an exercise runs", () => {
    const { scales, chords } = renderPage();
    fireEvent.click(screen.getAllByRole("button", { name: "Übung starten" })[0]!);
    expect(scales).toBeDisabled();
    expect(chords).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Übung beenden" }));
    expect(chords).toBeEnabled();
  });
});
