import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to }: { children: ReactNode; to?: string }) => (
    <a href={typeof to === "string" ? to : "/"}>{children}</a>
  ),
  useNavigate: () => async () => {},
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
  },
}));

import { Route } from "@/routes/auth";

afterEach(cleanup);

describe("login page", () => {
  it("asks for email and password", async () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Anmeldeseite fehlt");
    vi.spyOn(Route, "useSearch").mockReturnValue({});
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Page />
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByLabelText("E-Mail")).toBeInTheDocument();
    });
    expect(screen.getByLabelText("E-Mail")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Passwort")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Anmelden" })).toBeInTheDocument();
  });
});
