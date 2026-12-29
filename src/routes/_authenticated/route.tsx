import { createFileRoute, Outlet, redirect, useMatchRoute } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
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

function AppLayout() {
  const matchRoute = useMatchRoute();
  const onboarding = Boolean(matchRoute({ to: "/onboarding" }));

  if (onboarding) return <Outlet />;

  return (
    <div className="min-h-screen pb-24 md:pb-0">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] px-4 py-6 sm:px-8 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
