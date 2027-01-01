import { createFileRoute } from "@tanstack/react-router";
import { CompositionPage } from "@/components/music/CompositionPage";
import { APP_NAME } from "@/config/app";
import { pageContentQuery } from "@/lib/page-content-store";

export const Route = createFileRoute("/komposition")({
  head: () => ({
    meta: [
      { title: `Komposition – ${APP_NAME}` },
      {
        name: "description",
        content: "Eigene Licks, Solos und Akkordgriffe im Builder setzen.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("komposition")),
  component: CompositionPage,
});
