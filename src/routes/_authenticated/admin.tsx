import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BuilderAdmin } from "@/components/admin/BuilderAdmin";
import { ExercisesAdmin } from "@/components/admin/ExercisesAdmin";
import { PageEditor } from "@/components/admin/PageEditor";
import { ProgressionsAdmin } from "@/components/admin/ProgressionsAdmin";
import { PageHeader, StateMessage } from "@/components/music/controls";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_NAME } from "@/config/app";
import { isAdminProfile } from "@/lib/admin/access";
import { profileQuery } from "@/lib/data";
import { PAGE_IDS } from "@/lib/page-content";
import { pageContentQuery } from "@/lib/page-content-store";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [{ title: `Admin – ${APP_NAME}` }, { name: "robots", content: "noindex" }],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(profileQuery),
      ...PAGE_IDS.map((page) => context.queryClient.ensureQueryData(pageContentQuery(page))),
    ]),
  component: AdminPage,
  errorComponent: () => (
    <StateMessage
      title="Der Adminbereich konnte nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
});

const TAB =
  "h-10 px-4 font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground";

function AdminPage() {
  const { data: profile } = useSuspenseQuery(profileQuery);

  if (!isAdminProfile(profile)) {
    return (
      <StateMessage
        title="Dieser Bereich ist nicht verfügbar"
        text="Für dein Konto ist hier nichts freigeschaltet."
      >
        <Button asChild className="h-11">
          <Link to="/dashboard">Zurück zum Dashboard</Link>
        </Button>
      </StateMessage>
    );
  }

  return (
    <>
      <PageHeader
        title="Admin"
        lead="Akkordfolgen, Builder-Vorlagen, Übungen und Seitentexte anlegen, prüfen und veröffentlichen. Tabs und Akkorddiagramme lassen sich aus eigenen oder lizenzierten Screenshots übernehmen."
      />
      <Tabs defaultValue="progressions">
        <TabsList className="h-auto rounded-lg border border-border bg-secondary">
          <TabsTrigger value="progressions" className={TAB}>
            Akkordfolgen
          </TabsTrigger>
          <TabsTrigger value="builder" className={TAB}>
            Builder
          </TabsTrigger>
          <TabsTrigger value="exercises" className={TAB}>
            Übungen
          </TabsTrigger>
          <TabsTrigger value="pages" className={TAB}>
            Texte
          </TabsTrigger>
        </TabsList>
        {/* Kept mounted so an open form survives a tab switch. */}
        <TabsContent value="progressions" forceMount className="mt-4 data-[state=inactive]:hidden">
          <ProgressionsAdmin />
        </TabsContent>
        <TabsContent value="builder" forceMount className="mt-4 data-[state=inactive]:hidden">
          <BuilderAdmin />
        </TabsContent>
        <TabsContent value="exercises" forceMount className="mt-4 data-[state=inactive]:hidden">
          <ExercisesAdmin />
        </TabsContent>
        <TabsContent value="pages" className="mt-4">
          <PageEditor />
        </TabsContent>
      </Tabs>
    </>
  );
}
