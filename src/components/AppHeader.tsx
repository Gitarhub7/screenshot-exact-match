import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Guitar, Home, LogOut, Music2, ShieldCheck, User } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { ADMIN_NAV_ITEM, APP_SLOGAN, NAV_ITEMS } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";
import { isAdminProfile } from "@/lib/admin/access";
import { authUserQuery, optionalProfileQuery } from "@/lib/data";
import { currentPathWithSearch, rememberReturnTo } from "@/lib/session";

const NAV_ICONS = {
  "/dashboard": Home,
  "/akkordfolgen": Music2,
  "/griffbrett": Guitar,
  "/profil": User,
} as const;

const LOGIN_PATHS = new Set(["/dashboard", "/griffbrett", "/profil"]);

const BASE_NAV = NAV_ITEMS.map((item) => ({ ...item, icon: NAV_ICONS[item.to] }));
const ADMIN_NAV = [...BASE_NAV, { ...ADMIN_NAV_ITEM, icon: ShieldCheck }];

export function AppHeader({ compact = false }: { compact?: boolean }) {
  const { data: user } = useQuery(authUserQuery);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signedIn = Boolean(user);
  const { data: profile } = useQuery({ ...optionalProfileQuery, enabled: signedIn });
  const isAdmin = signedIn && profile?.id === user?.id && isAdminProfile(profile);
  const NAV = isAdmin ? ADMIN_NAV : BASE_NAV;

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/", replace: true });
  }

  function goLogin() {
    const next = currentPathWithSearch();
    rememberReturnTo(next);
    void navigate({ to: "/auth", search: { next } });
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex min-h-12 w-full max-w-[90rem] items-center gap-3 px-4 py-1.5 sm:gap-5 sm:px-8">
          <Link to="/" aria-label="Zur Startseite" className="shrink-0">
            <Logo />
          </Link>
          <p className="hidden min-w-0 flex-1 truncate font-display text-sm text-muted-foreground lg:block">
            {APP_SLOGAN}
          </p>
          {!compact && (
            <nav aria-label="Hauptnavigation" className="ml-auto hidden items-center gap-1 md:flex">
              {NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  activeProps={{ className: "bg-accent text-foreground" }}
                >
                  {item.label}
                  {!signedIn && LOGIN_PATHS.has(item.to) ? (
                    <span className="ml-1 text-[11px] font-normal text-muted-foreground">Login</span>
                  ) : null}
                </Link>
              ))}
            </nav>
          )}
          {signedIn ? (
            <Button variant="ghost" size="sm" onClick={signOut} className="ml-auto shrink-0 md:ml-0">
              <LogOut /> Abmelden
            </Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={goLogin} className="ml-auto h-9 shrink-0 px-3 md:ml-0">
              Anmelden
            </Button>
          )}
        </div>
        <p className="truncate border-t border-border/70 px-4 py-1.5 font-display text-xs text-muted-foreground lg:hidden">
          {APP_SLOGAN}
        </p>
      </header>
      {!compact && (
        <nav
          aria-label="Hauptnavigation mobil"
          className={`fixed inset-x-0 bottom-0 z-40 grid ${isAdmin ? "grid-cols-[repeat(5,auto)]" : "grid-cols-4"} border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] md:hidden`}
        >
          {NAV.map((item) => {
            const needsLogin = !signedIn && LOGIN_PATHS.has(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 ${isAdmin ? "px-0.5 text-[10px]" : "px-1 text-[11px]"} font-medium text-muted-foreground`}
                activeProps={{ className: "text-primary" }}
              >
                <item.icon className="size-5 shrink-0" aria-hidden />
                <span className="max-w-full truncate">{item.label}</span>
                {needsLogin ? <span className="text-[10px] leading-none">Login</span> : null}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
