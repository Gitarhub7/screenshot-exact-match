import { createFileRoute, redirect } from "@tanstack/react-router";

/** Former profile page; settings now live on the dashboard. */
export const Route = createFileRoute("/_authenticated/profil")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard", replace: true });
  },
});
