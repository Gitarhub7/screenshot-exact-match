import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, StateMessage } from "@/components/music/controls";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import { authUserQuery, profileQuery, sessionsQuery, skillStatsQuery, templatesQuery } from "@/lib/data";
import {
  nextOpenExercise,
  rankExercises,
  readCompletedExercises,
} from "@/lib/exercises";
import { LEARNING_GOALS, phrasingExercises, progressionTemplates, targetExercises } from "@/lib/templates";
import { formatKey, parseKeyId } from "@/music/core/theory";
import { GUITAR_TYPES } from "@/music/guitar/fretboard";
import { levelRingColor } from "@/lib/exercises";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: `Heute – ${APP_NAME}` }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(profileQuery),
      context.queryClient.ensureQueryData(templatesQuery),
      context.queryClient.ensureQueryData(sessionsQuery),
      context.queryClient.ensureQueryData(skillStatsQuery),
    ]),
  component: Dashboard,
  errorComponent: () => (
    <StateMessage
      title="Die Übersicht konnte nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
});

function Dashboard() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: templates } = useSuspenseQuery(templatesQuery);
  const { data: sessions } = useSuspenseQuery(sessionsQuery);
  const { data: stats } = useSuspenseQuery(skillStatsQuery);
  const { data: user } = useQuery(authUserQuery);
  const { naming, guitarType, maxFret } = useGuitar();
  const [completed, setCompleted] = useState<string[]>([]);

  useEffect(() => {
    setCompleted(readCompletedExercises(user?.id ?? null));
  }, [user?.id]);

  const progressions = progressionTemplates(templates);
  const favorite = profile.favorite_keys[0];
  const favoriteKey = favorite ? parseKeyId(favorite) : null;
  const suggestion = progressions[0];
  const lastSession = sessions[0];
  const goals = LEARNING_GOALS.filter((goal) => profile.learning_goals.includes(goal.value));
  const practicedKeys = stats.filter((stat) => stat.dimension === "key").slice(0, 6);
  const greeting = profile.display_name ? `Hallo ${profile.display_name}` : "Heute üben";
  const ranked = useMemo(
    () => rankExercises(targetExercises(templates), phrasingExercises(templates)),
    [templates],
  );
  const nextExercise = nextOpenExercise(ranked, new Set(completed), true);

  return (
    <>
      <PageHeader
        title={greeting}
        lead="Eine kurze Einheit reicht: Akkordfolge wählen, Variante vergleichen, mit dem Loop spielen."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Nächste Übung">
          {nextExercise ? (
            <>
              <div className="flex items-start gap-3">
                <span
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-[3px] text-sm font-bold"
                  style={{ borderColor: levelRingColor(nextExercise.level) }}
                  aria-label={`Level ${nextExercise.level}`}
                >
                  {nextExercise.level}
                </span>
                <div>
                  <p className="font-display text-2xl font-semibold">{nextExercise.template.title}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{nextExercise.instruction}</p>
                </div>
              </div>
              <Button asChild className="mt-4 h-11">
                <Link to="/">Übung öffnen</Link>
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Alle vorhandenen Übungen sind abgehakt.</p>
          )}
        </Panel>

        <Panel
          title="Letzte Akkordfolge"
          hint="Eine vorhandene Folge, in einer Tonart die zu dir passt."
        >
          {suggestion ? (
            <>
              <p className="font-display text-2xl font-semibold">{suggestion.template.title}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {suggestion.template.description}
              </p>
              {favoriteKey && (
                <p className="mt-2 text-sm">Start in {formatKey(favoriteKey, naming)}</p>
              )}
              <Button asChild className="mt-4 h-11">
                <Link
                  to="/"
                  search={{
                    t: suggestion.template.id,
                    ...(favorite ? { k: favorite } : {}),
                  }}
                >
                  Folge öffnen
                </Link>
              </Button>
            </>
          ) : (
            <StateMessage
              title="Noch keine Vorlagen"
              text="Öffne die Akkordfolgen und gib eine eigene Folge ein."
            >
              <Button asChild>
                <Link to="/akkordfolgen">Zu den Akkordfolgen</Link>
              </Button>
            </StateMessage>
          )}
        </Panel>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel title="Dein Setup" hint="Diese Grenzen gelten für jede Übung.">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Gitarre</dt>
              <dd className="font-semibold">{GUITAR_TYPES[guitarType].label}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Höchster Bund</dt>
              <dd className="font-semibold">{maxFret}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Schreibweise</dt>
              <dd className="font-semibold">
                {naming === "german" ? "Deutsch (H/B)" : "International (B/Bb)"}
              </dd>
            </div>
          </dl>
          <Button asChild variant="secondary" className="mt-4 h-11">
            <Link to="/profil">Profil anpassen</Link>
          </Button>
        </Panel>

        <Panel title="Fortschritt">
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch keine Übung eingetragen.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {sessions.slice(0, 5).map((session) => (
                <li
                  key={session.id}
                  className="flex justify-between gap-3 border-b border-border py-2 last:border-0"
                >
                  <span>{session.title ?? "Übung"}</span>
                  <span className="font-mono text-muted-foreground">
                    {session.tempo_bpm} BPM ·{" "}
                    {session.duration_seconds < 60
                      ? `${session.duration_seconds} s`
                      : `${Math.round(session.duration_seconds / 60)} min`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {lastSession && (
            <p className="mt-3 text-xs text-muted-foreground">
              Zuletzt geübt: {new Date(lastSession.created_at).toLocaleString("de-DE")}
            </p>
          )}
          <div className="mt-4">
            <p className="text-sm font-semibold">Ziele und Tonarten</p>
            {goals.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Noch keine Ziele gewählt. Du kannst sie im Profil setzen.
              </p>
            ) : (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {goals.map((goal) => (
                  <li key={goal.value}>{goal.label}</li>
                ))}
              </ul>
            )}
            {practicedKeys.length > 0 && (
              <p className="mt-4 text-sm text-muted-foreground">
                Geübte Tonarten: {practicedKeys.map((stat) => stat.dimension_value).join(", ")}
              </p>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
