import { createFileRoute, redirect } from "@tanstack/react-router";
import { parseWorkspaceSearch } from "@/lib/workspace-search";

export const Route = createFileRoute("/akkordfolgen/spielen")({
  validateSearch: (search: Record<string, unknown>) => parseWorkspaceSearch(search),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/", search });
  },
});
