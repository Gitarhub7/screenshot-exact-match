import { createFileRoute, Outlet, redirect, useMatchRoute } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/data";
import { rememberReturnTo } from "@/lib/session";

function destinationOf(location: { pathname: string; searchStr?: string }): string {
  return `${location.pathname}${location.searchStr ?? ""}`;
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      const next = destinationOf(location);
      rememberReturnTo(next);
      throw redirect({ to: "/auth", search: { next } });
    }
    const profile = await context.queryClient.ensureQueryData(profileQuery);
    if (!profile.onboarded_at && location.pathname !== "/onboarding") {
      rememberReturnTo(destinationOf(location));
      throw redirect({ to: "/onboarding" });
    }
  },
  component: AppLayout,
});

function AppLayout() {
  const matchRoute = useMatchRoute();
  const onboarding = Boolean(matchRoute({ to: "/onboarding" }));

  if (onboarding) return <Outlet />;

  return (
    <div className="min-h-screen overflow-x-hidden pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-24">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] min-w-0 px-4 py-4 sm:px-8 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
