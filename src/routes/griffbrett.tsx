import { createFileRoute, redirect } from "@tanstack/react-router";

/** Former fretboard page; its contents live in the Skala and Akkorde sections of Übungen. */
export const Route = createFileRoute("/griffbrett")({
  beforeLoad: () => {
    throw redirect({ to: "/", search: { bereich: "skala" }, replace: true });
  },
});
