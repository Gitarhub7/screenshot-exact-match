import { createFileRoute, redirect } from "@tanstack/react-router";

/** Former setup page; first login now opens the dashboard with a one-time guide. */
export const Route = createFileRoute("/_authenticated/onboarding")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard", replace: true });
  },
});
