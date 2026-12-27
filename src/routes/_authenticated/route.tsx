import { createFileRoute, Link, Outlet, redirect, useMatchRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Guitar, Home, ListMusic, LogOut, Music2, User } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/data";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const profile = await context.queryClient.ensureQueryData(profileQuery);
    if (!profile.onboarded_at && location.pathname !== "/onboarding") {
      throw redirect({ to: "/onboarding" });
    }
  },
  component: AppLayout,
});

const NAV = [
  { to: "/dashboard", label: "Heute", icon: Home },
  { to: "/akkordfolgen", label: "Akkordfolgen", icon: Music2 },
  { to: "/bibliothek", label: "Bibliothek", icon: BookOpen },
  { to: "/griffbrett", label: "Griffbrett", icon: Guitar },
  { to: "/repertoire", label: "Repertoire", icon: ListMusic },
  { to: "/profil", label: "Profil", icon: User },
] as const;

function AppLayout() {
  const matchRoute = useMatchRoute();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const onboarding = Boolean(matchRoute({ to: "/onboarding" }));

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  if (onboarding) return <Outlet />;

  return (
    <div className="min-h-screen pb-24 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link to="/dashboard" aria-label="Zur Übersicht"><Logo /></Link>
          <nav aria-label="Hauptnavigation" className="hidden flex-1 items-center gap-1 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Button variant="ghost" size="sm" onClick={signOut} className="ml-auto">
            <LogOut /> Abmelden
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <nav aria-label="Hauptnavigation mobil" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-background md:hidden">
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-muted-foreground"
            activeProps={{ className: "text-primary" }}
          >
            <item.icon className="size-5" aria-hidden />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
