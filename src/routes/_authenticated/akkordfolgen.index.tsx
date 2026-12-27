import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Panel, StateMessage } from "@/components/music/controls";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import { templatesQuery } from "@/lib/data";
import { progressionTemplates } from "@/lib/templates";
import { encodeProgression } from "@/lib/workspace-params";
import { progressionFromSymbols, romanNumeral } from "@/music/core/progression";
import { keyId } from "@/music/core/theory";

export const Route = createFileRoute("/_authenticated/akkordfolgen/")({
  head: () => ({ meta: [{ title: `Akkordfolgen – ${APP_NAME}` }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(templatesQuery),
  component: Progressions,
  errorComponent: () => <StateMessage title="Vorlagen konnten nicht geladen werden" text="Prüfe deine Verbindung und lade die Seite neu." />,
  notFoundComponent: () => <StateMessage title="Nicht gefunden" />,
});

function Progressions() {
  const { data } = useSuspenseQuery(templatesQuery);
  const { naming } = useGuitar();
  const navigate = useNavigate();
  const templates = progressionTemplates(data);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  function openOwn(event: React.FormEvent) {
    event.preventDefault();
    const result = progressionFromSymbols(text, naming);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    void navigate({
      to: "/akkordfolgen/spielen",
      search: { c: encodeProgression(result.value.content), k: keyId(result.value.key), n: "Eigene Folge" },
    });
  }

  return (
    <>
      <PageHeader title="Aus Standard wird deins" lead="Wähle eine Folge – du bekommst sie in jeder Tonart als Basis, Aufgepeppt und Profi." />
      {templates.length === 0 ? (
        <StateMessage title="Noch keine Vorlagen" text="Es sind keine Akkordfolgen hinterlegt. Gib unten deine eigene Folge ein." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(["major", "minor"] as const).flatMap((mode) =>
            templates
              .filter((entry) => entry.content.mode === mode)
              .map(({ template, content }) => (
                <Link
                  key={template.id}
                  to="/akkordfolgen/spielen"
                  search={{ t: template.id }}
                  className="group rounded-xl border border-border bg-card p-5 shadow-soft transition-colors hover:border-primary/60"
                >
                  <p className="text-xs font-semibold uppercase tracking-widest text-primary">{mode === "major" ? "Dur" : "Moll"}</p>
                  <h2 className="mt-2 text-2xl font-semibold">{content.chords.map((chord) => romanNumeral(chord, mode)).join(" – ")}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{template.description}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                    Öffnen <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              )),
          )}
        </div>
      )}

      <Panel className="mt-8" title="Eigene Akkordfolge" hint="Tippe zwei bis acht Akkordsymbole. Der erste Akkord bestimmt die Tonart – transponieren kannst du danach.">
        <form onSubmit={openOwn} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="own">Akkorde</Label>
            <Input id="own" className="h-11" placeholder={naming === "german" ? "z. B. Em C G D oder Hm G D A" : "z. B. Em C G D or Bm G D A"} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} />
          </div>
          <Button type="submit" variant="secondary" className="h-11">Varianten zeigen</Button>
        </form>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        <p className="mt-3 text-xs text-muted-foreground">
          Erkannt werden z. B. C, Am, G7, Fmaj7, Dm7, Esus4, Cadd9, Hm7b5, Edim.
          {naming === "german" ? " In deutscher Schreibweise ist H das internationale B, und B das internationale Bb." : ""}
        </p>
      </Panel>
    </>
  );
}
