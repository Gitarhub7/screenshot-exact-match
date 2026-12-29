import { createFileRoute } from "@tanstack/react-router";
import { PracticePage } from "@/components/music/PracticePage";
import { StateMessage } from "@/components/music/controls";
import { APP_DESCRIPTION, APP_NAME } from "@/config/app";
import { exercisesQuery, templatesQuery } from "@/lib/data";
import { compact } from "@/lib/workspace-params";
import { parseWorkspaceSearch, type WorkspaceSearch } from "@/lib/workspace-search";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): WorkspaceSearch => parseWorkspaceSearch(search),
  head: () => ({
    meta: [
      { title: `Übungen – ${APP_NAME}` },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: `${APP_NAME} – Akkordfolge üben` },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(templatesQuery),
      context.queryClient.ensureQueryData(exercisesQuery),
    ]),
  component: HomeWorkspace,
  errorComponent: () => (
    <StateMessage
      title="Die Übung konnte nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
});

function HomeWorkspace() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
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
