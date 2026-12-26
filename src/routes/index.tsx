import { createFileRoute, Link } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { APP_DESCRIPTION, APP_NAME, APP_TAGLINE } from "@/config/app";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: `${APP_NAME} – Frei spielen in jeder Tonart` },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: `${APP_NAME} – Frei spielen in jeder Tonart` },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STEPS = [
  { title: "Tonart und Akkordfolge wählen", text: "Sieben bewährte Pop- und Rock-Folgen oder deine eigene – in allen zwölf Tonarten." },
  { title: "Drei Varianten vergleichen", text: "Basis, Aufgepeppt und Profi: mit Griffbildern, Tabulatur und Intervallen auf dem Griffbrett." },
  { title: "Mit Begleit-Loop üben", text: "Zielton treffen, Phrase formen, Tempo steigern – und die beste Idee im Repertoire sichern." },
];

const FACTS = [
  { title: "Immer spielbar", text: "Jede Übung bleibt unter deinem höchsten Bund – Westerngitarre bis 15, E-Gitarre bis 22, anpassbar." },
  { title: "Alles stimmt überein", text: "Tabulatur, Griffbrett und Ton entstehen aus denselben Noten. Was du siehst, ist was du hörst." },
  { title: "Regeln statt Zufall", text: "Keine KI-Generierung: Die Varianten folgen nachvollziehbaren Harmonie-Regeln und sind jedes Mal gleich." },
];

function Index() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <Button asChild variant="ghost">
          <Link to="/auth">Anmelden</Link>
        </Button>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-20">
        <section className="py-12 sm:py-20">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">Für fortgeschrittene Gitarristinnen und Gitarristen</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight sm:text-6xl">{APP_TAGLINE}</h1>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
            Du kennst Akkorde, Barrés und Pentatonik. Hier lernst du, sie in jeder Lage zu verbinden – mit Zieltönen statt Tonleiter-Gedudel.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg" className="h-12 px-8 text-base">
              <Link to="/auth" search={{ mode: "signup" }}>Kostenlos starten</Link>
            </Button>
            <p className="text-sm text-muted-foreground">Konto in einer Minute – erste Akkordfolge direkt danach.</p>
          </div>
        </section>

        <section aria-labelledby="how" className="border-t border-border py-12">
          <h2 id="how" className="text-2xl font-semibold">So übst du</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-xl border border-border bg-card p-5">
                <span className="font-display text-3xl font-semibold text-primary">{index + 1}</span>
                <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="why" className="border-t border-border py-12">
          <h2 id="why" className="text-2xl font-semibold">Worauf du dich verlassen kannst</h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-3">
            {FACTS.map((fact) => (
              <li key={fact.title}>
                <h3 className="text-lg font-semibold">{fact.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{fact.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
