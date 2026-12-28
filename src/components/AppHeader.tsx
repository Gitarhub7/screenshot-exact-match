import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Guitar, Home, ListMusic, LogOut, Music2, User } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";
import { authUserQuery } from "@/lib/data";
import { currentPathWithSearch, rememberReturnTo } from "@/lib/session";

const NAV_ICONS = {
  "/dashboard": Home,
  "/akkordfolgen": Music2,
  "/bibliothek": BookOpen,
  "/griffbrett": Guitar,
  "/repertoire": ListMusic,
  "/profil": User,
} as const;

const NAV = NAV_ITEMS.map((item) => ({ ...item, icon: NAV_ICONS[item.to] }));

export function AppHeader({ compact = false }: { compact?: boolean }) {
  const { data: user, isFetched } = useQuery(authUserQuery);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signedIn = Boolean(user);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/", replace: true });
  }

  function goLogin() {
    rememberReturnTo(currentPathWithSearch());
    void navigate({ to: "/auth" });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link to="/" aria-label="Zur Startseite">
          <Logo />
        </Link>
        {signedIn && !compact && (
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
        )}
        {signedIn ? (
          <Button variant="ghost" size="sm" onClick={signOut} className="ml-auto">
            <LogOut /> Abmelden
          </Button>
        ) : isFetched ? (
          <Button variant="ghost" size="sm" onClick={goLogin} className="ml-auto">
            Anmelden
          </Button>
        ) : (
          <span className="ml-auto" />
        )}
      </div>
      {signedIn && !compact && (
        <nav
          aria-label="Hauptnavigation mobil"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-background md:hidden"
        >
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
      )}
    </header>
  );
}
