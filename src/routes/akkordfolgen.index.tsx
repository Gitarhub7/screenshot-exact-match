import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Panel, StateMessage } from "@/components/music/controls";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import { authUserQuery, templatesQuery } from "@/lib/data";
import {
  progressionOwnerId,
  readSavedProgressions,
  type SavedProgression,
} from "@/lib/saved-progressions";
import {
  customProgressionTitle,
  progressionChordLine,
  progressionRomanLabel,
  relativeAxisHint,
} from "@/lib/progressions";
import { progressionTemplates } from "@/lib/templates";
import { encodeProgression } from "@/lib/workspace-params";
import { progressionFromSymbols } from "@/music/core/progression";
import { keyFromPc, keyId } from "@/music/core/theory";

export const Route = createFileRoute("/akkordfolgen/")({
  head: () => ({ meta: [{ title: `Akkordfolgen – ${APP_NAME}` }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(templatesQuery),
  component: Progressions,
  errorComponent: () => (
    <StateMessage
      title="Vorlagen konnten nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
  notFoundComponent: () => <StateMessage title="Nicht gefunden" />,
});

function Progressions() {
  const { data } = useSuspenseQuery(templatesQuery);
  const { naming } = useGuitar();
  const navigate = useNavigate();
  const templates = progressionTemplates(data);
  const { data: user } = useQuery(authUserQuery);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedProgression[]>([]);

  useEffect(() => {
    setSaved(readSavedProgressions(progressionOwnerId(user?.id)));
  }, [user?.id]);

  function openOwn(event: React.FormEvent) {
    event.preventDefault();
    const result = progressionFromSymbols(text, naming);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    void navigate({
      to: "/",
      search: {
        c: encodeProgression(result.value.content),
        k: keyId(result.value.key),
      },
    });
  }

  return (
    <div className="min-h-screen overflow-x-hidden pb-24 md:pb-8">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] min-w-0 px-4 py-4 sm:px-8 sm:py-8">
        <PageHeader
          title="Alle Akkordfolgen"
          lead="Wähle eine Folge – du bekommst sie in jeder Tonart als Basis, Aufgepeppt und Profi."
        />
        <Panel
          className="mb-5"
          title="Eigene Akkordfolge"
          hint="Tippe zwei bis acht Akkordsymbole. Der erste Akkord bestimmt die Tonart – transponieren kannst du danach."
        >
          <form onSubmit={openOwn} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1 space-y-1.5">
              <Label htmlFor="own">Akkorde</Label>
              <Input
                id="own"
                className="h-11"
                placeholder={
                  naming === "german"
                    ? "z. B. Em C G D oder Hm G D A"
                    : "z. B. Em C G D or Bm G D A"
                }
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setError(null);
                }}
              />
            </div>
            <Button type="submit" variant="secondary" className="h-11">
              Varianten zeigen
            </Button>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
        </Panel>
        {saved.length > 0 && (
          <section className="mb-5">
            <h2 className="mb-2 font-display text-xl font-semibold">Gespeichert</h2>
            <ul className="divide-y divide-border rounded-xl border border-border bg-card/70">
              {saved.map((entry) => (
                <li key={entry.id}>
                  <Link
                    to="/"
                    search={{ c: encodeProgression(entry.content), k: entry.keyId }}
                    className="flex flex-col gap-1 px-3 py-3 transition-colors hover:bg-accent/50 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-4"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-lg font-semibold">{entry.title}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {progressionRomanLabel(entry.content)} ·{" "}
                        {entry.content.mode === "major" ? "Dur" : "Moll"}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-primary">Öffnen</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {templates.length === 0 ? (
          <StateMessage
            title="Noch keine Vorlagen"
            text="Es sind keine Akkordfolgen hinterlegt. Gib oben deine eigene Folge ein."
          />
        ) : (
          <div className="space-y-5">
            {(["major", "minor"] as const).map((mode) => {
              const group = templates.filter((entry) => entry.content.mode === mode);
              if (group.length === 0) return null;
              const previewKey = keyFromPc(mode === "major" ? 0 : 9, mode);
              return (
                <section key={mode}>
                  <h2 className="mb-2 font-display text-xl font-semibold">
                    {mode === "major" ? "Dur" : "Moll"}
                  </h2>
                  <ul className="divide-y divide-border rounded-xl border border-border bg-card/70">
                    {group.map(({ template, content }) => {
                      const chords = progressionChordLine(content, previewKey, naming);
                      const axisHint = relativeAxisHint(content);
                      const customTitle = customProgressionTitle(template.title, content);
                      return (
                        <li key={template.id}>
                          <Link
                            to="/"
                            search={{ t: template.id }}
                            className="flex flex-col gap-1 px-3 py-3 transition-colors hover:bg-accent/50 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-4"
                          >
                            <div className="min-w-0">
                              {customTitle && (
                                <p className="text-sm font-semibold">{customTitle}</p>
                              )}
                              <p className="font-display text-lg font-semibold">
                                {progressionRomanLabel(content)} ·{" "}
                                {mode === "major" ? "Dur" : "Moll"}
                              </p>
                              <p className="mt-0.5 font-medium">{chords}</p>
                              <p className="mt-0.5 text-sm text-muted-foreground">
                                {template.description}
                              </p>
                              {axisHint && (
                                <p className="mt-1 text-xs text-muted-foreground">{axisHint}</p>
                              )}
                            </div>
                            <span className="shrink-0 text-sm font-semibold text-primary">
                              Öffnen
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
