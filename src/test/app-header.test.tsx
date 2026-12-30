import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { AppHeader, headerAuthState } from "@/components/AppHeader";

const auth = vi.hoisted(() => ({
  user: null as { id: string } | null,
  pending: false,
  admin: false,
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: {
    children: ReactNode;
    to?: string;
    className?: string;
    activeProps?: unknown;
  }) => (
    <a href={typeof to === "string" ? to : "/"} className={props.className}>
      {children}
    </a>
  ),
  useNavigate: () => async () => {},
}));

vi.mock("@/lib/data", () => ({
  authUserQuery: {
    queryKey: ["auth-user"],
    queryFn: () =>
      auth.pending ? new Promise(() => {}) : Promise.resolve(auth.user),
  },
  optionalProfileQuery: {
    queryKey: ["profile", "optional"],
    queryFn: async () =>
      auth.user ? { id: auth.user.id, is_admin: auth.admin } : null,
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: async () => {} } },
}));

afterEach(() => {
  cleanup();
  auth.user = null;
  auth.pending = false;
  auth.admin = false;
});

function renderHeader() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AppHeader />
    </QueryClientProvider>,
  );
}

describe("header auth visibility", () => {
  it("keeps login, logout and admin hidden while the session is restored", () => {
    expect(
      headerAuthState({
        authPending: true,
        signedIn: false,
        profilePending: false,
        isAdmin: false,
      }),
    ).toEqual({
      ready: false,
      showLogin: false,
      showLogout: false,
      showAdmin: false,
      showLoginHints: false,
    });
    auth.pending = true;
    renderHeader();
    expect(screen.queryByRole("button", { name: "Anmelden" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Abmelden" })).toBeNull();
    expect(screen.queryByText("Login")).toBeNull();
    expect(screen.queryByText("Admin")).toBeNull();
  });

  it("shows login and destination hints for guests", async () => {
    renderHeader();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Anmelden" })).toBeInTheDocument();
    });
    expect(screen.getAllByText("Login").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Übungen").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Theorie").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Komposition").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0);
    expect(screen.queryByText("Heute")).toBeNull();
    expect(screen.queryByText("Profil")).toBeNull();
    expect(screen.queryByText(/Du kennst die Akkorde/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Abmelden" })).toBeNull();
    expect(screen.queryByText("Admin")).toBeNull();
  });

  it("shows logout for signed-in users and admin only for admins", async () => {
    auth.user = { id: "u1" };
    auth.admin = true;
    renderHeader();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Abmelden" })).toBeInTheDocument();
    });
    expect(screen.getAllByText("Admin").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Anmelden" })).toBeNull();
    expect(screen.queryByText("Login")).toBeNull();
  });
});
