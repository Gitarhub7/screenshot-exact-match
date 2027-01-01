import { createFileRoute } from "@tanstack/react-router";
import { TheoryPage } from "@/components/music/TheoryPage";
import { APP_NAME } from "@/config/app";
import { pageContentQuery } from "@/lib/page-content-store";

export const Route = createFileRoute("/theorie")({
  head: () => ({
    meta: [
      { title: `Theorie – ${APP_NAME}` },
      {
        name: "description",
        content:
          "Harmonielehre und Griffbrett: Töne, Intervalle, Tonarten, Akkorde und der Weg zum Solo.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("theorie")),
  component: TheoryPage,
});
