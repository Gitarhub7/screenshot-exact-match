import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PracticePage } from "@/components/music/PracticePage";
import { StartPage } from "@/components/music/StartPage";
import { StateMessage } from "@/components/music/controls";
import { APP_NAME } from "@/config/app";
import { useHydrated } from "@/hooks/use-hydrated";
import { authUserQuery, exercisesQuery, templatesQuery } from "@/lib/data";
import { pageContentQuery } from "@/lib/page-content-store";
import { START_HEADLINE, START_HERO } from "@/lib/start-content";
import { compact } from "@/lib/workspace-params";
import { parseWorkspaceSearch, type WorkspaceSearch } from "@/lib/workspace-search";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): WorkspaceSearch =>
    parseWorkspaceSearch(search),
  head: () => ({
    meta: [
      { title: `${APP_NAME} – ${START_HEADLINE}` },
      { name: "description", content: START_HERO.text },
      { property: "og:title", content: `${APP_NAME} – ${START_HEADLINE}` },
      { property: "og:description", content: START_HERO.text },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(templatesQuery),
      context.queryClient.ensureQueryData(exercisesQuery),
      context.queryClient.ensureQueryData(pageContentQuery("start")),
      context.queryClient.ensureQueryData(pageContentQuery("uebungen")),
    ]),
  component: HomeWorkspace,
  errorComponent: () => (
    <StateMessage
      title="Die Seite konnte nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
});

function HomeWorkspace() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const hydrated = useHydrated();
  const { data: user, isPending } = useQuery(authUserQuery);
  const authPending = !hydrated || isPending;

  if (!authPending && user) {
    return (
      <PracticePage
        search={search}
        onSearch={(patch) =>
          void navigate({
            search: (prev: WorkspaceSearch) => compact({ ...prev, ...patch }),
            replace: true,
            resetScroll: false,
          })
        }
      />
    );
  }

  return <StartPage />;
}
