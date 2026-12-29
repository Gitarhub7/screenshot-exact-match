import { createFileRoute, redirect } from "@tanstack/react-router";

/** Former overview page; the list now opens on top of the Übungen page. */
export const Route = createFileRoute("/akkordfolgen/")({
  beforeLoad: () => {
    throw redirect({ to: "/", search: { alle: 1 }, replace: true });
  },
});
