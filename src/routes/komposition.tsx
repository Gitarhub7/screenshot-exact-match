import { createFileRoute } from "@tanstack/react-router";
import { CompositionPage, type CompositionSearch } from "@/components/music/CompositionPage";
import { APP_NAME } from "@/config/app";
import { pageContentQuery } from "@/lib/page-content-store";
import { str } from "@/lib/workspace-params";

function parseCompositionSearch(search: Record<string, unknown>): CompositionSearch {
  const art = search["art"];
  const parsed: CompositionSearch = {};
  if (
    art === "lick" ||
    art === "riff" ||
    art === "solo" ||
    art === "akkord" ||
    art === "folge" ||
    art === "song"
  ) {
    parsed.art = art;
  }
  const id = str(search["id"]);
  if (id) parsed.id = id;
  return parsed;
}

export const Route = createFileRoute("/komposition")({
  head: () => ({
    meta: [
      { title: `Komposition – ${APP_NAME}` },
      {
        name: "description",
        content: "Eigene Licks, Riffs, Solos, Akkorde, Akkordfolgen und Songs im Builder setzen.",
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): CompositionSearch =>
    parseCompositionSearch(search),
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("komposition")),
  component: CompositionRoute,
});

function CompositionRoute() {
  const search = Route.useSearch();
  return <CompositionPage search={search} />;
}
