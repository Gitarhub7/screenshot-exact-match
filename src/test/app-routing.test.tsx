import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { parseWorkspaceSearch } from "@/lib/workspace-search";
import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it.each(["/dashboard", "/griffbrett", "/profil", "/akkordfolgen", "/admin", "/theorie", "/komposition"])(
    "matches a page for %s",
    (path) => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    },
  );

  it.each([
    ["/griffbrett", { bereich: "skala" }],
    ["/akkordfolgen", { alle: 1 }],
    ["/akkordfolgen/spielen", { t: "abc" }],
  ])("redirects the former page %s to Übungen without a login", (path, search) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes(path);
    expect(matches.map((match) => match.routeId)).not.toContain("/_authenticated");
    const route = router.routesById[matches.at(-1)!.routeId as "/griffbrett"];
    const beforeLoad = route.options.beforeLoad as (ctx: unknown) => void;
    let thrown: unknown;
    try {
      beforeLoad({ search: { t: "abc" } });
    } catch (error) {
      thrown = error;
    }
    expect((thrown as { options: unknown }).options).toMatchObject({ to: "/", search });
  });

  it("redirects the former onboarding page to the dashboard", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/onboarding");
    const route = router.routesById[matches.at(-1)!.routeId as "/_authenticated/onboarding"];
    const beforeLoad = route.options.beforeLoad as (ctx: unknown) => void;
    let thrown: unknown;
    try {
      beforeLoad({});
    } catch (error) {
      thrown = error;
    }
    expect((thrown as { options: unknown }).options).toMatchObject({ to: "/dashboard" });
  });

  it("redirects the former profile page to the dashboard", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/profil");
    const route = router.routesById[matches.at(-1)!.routeId as "/_authenticated/profil"];
    const beforeLoad = route.options.beforeLoad as (ctx: unknown) => void;
    let thrown: unknown;
    try {
      beforeLoad({});
    } catch (error) {
      thrown = error;
    }
    expect((thrown as { options: unknown }).options).toMatchObject({ to: "/dashboard" });
  });

  it("falls back to the chord progression for unknown sections", () => {
    expect(parseWorkspaceSearch({ bereich: "skala" })).toEqual({ bereich: "skala" });
    expect(parseWorkspaceSearch({ bereich: "akkorde" })).toEqual({ bereich: "akkorde" });
    expect(parseWorkspaceSearch({ bereich: "nope", alle: 7 })).toEqual({});
    expect(parseWorkspaceSearch({ alle: "1" })).toEqual({ alle: 1 });
  });
});
