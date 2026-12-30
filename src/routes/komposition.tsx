import { createFileRoute } from "@tanstack/react-router";
import { CompositionPage } from "@/components/music/CompositionPage";
import { APP_NAME } from "@/config/app";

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
  component: CompositionPage,
});
