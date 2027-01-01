import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, StateMessage } from "@/components/music/controls";
import { GuideDialog } from "@/components/music/GuideDialog";
import { ProfileSettings } from "@/components/music/ProfileSettings";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import { useHydrated } from "@/hooks/use-hydrated";
import { resolveDashboardPractice } from "@/lib/dashboard";
import {
  authUserQuery,
  errorMessage,
  exercisesQuery,
  profileQuery,
  sessionsQuery,
  skillStatsQuery,
  templatesQuery,
  updateProfile,
} from "@/lib/data";
import { nextOpenExercise, rankExercises, loadCompletedExercises } from "@/lib/exercises";
import { progressionChordLine, progressionRomanLabel } from "@/lib/progressions";
import { LEARNING_GOALS } from "@/lib/templates";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";
import { formatKey, keyId, parseKeyId } from "@/music/core/theory";
import { GUITAR_TYPES } from "@/music/guitar/fretboard";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: `Dashboard – ${APP_NAME}` }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(profileQuery),
      context.queryClient.ensureQueryData(templatesQuery),
      context.queryClient.ensureQueryData(exercisesQuery),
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
  const page = usePageContent("dashboard");
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: templates } = useSuspenseQuery(templatesQuery);
  const { data: exercises } = useSuspenseQuery(exercisesQuery);
  const { data: sessions } = useSuspenseQuery(sessionsQuery);
  const { data: stats } = useSuspenseQuery(skillStatsQuery);
  const hydrated = useHydrated();
  const { data: user, isPending: authQueryPending } = useQuery(authUserQuery);
  const authPending = !hydrated || authQueryPending;
  const { naming, guitarType, maxFret } = useGuitar();
  const queryClient = useQueryClient();
  const [completed, setCompleted] = useState<string[]>([]);
  const [progressReady, setProgressReady] = useState(false);
  const markGuided = useMutation({
    mutationFn: () => updateProfile({ onboarded_at: new Date().toISOString() }),
    onSuccess: (updated) => {
      queryClient.setQueryData(profileQuery.queryKey, updated);
    },
    onError: (error) => toast.error(`Speichern fehlgeschlagen: ${errorMessage(error)}`),
  });

  useEffect(() => {
    if (authPending) return;
    let cancelled = false;
    setProgressReady(false);
    void loadCompletedExercises(user?.id ?? null).then((ids) => {
      if (cancelled) return;
      setCompleted(ids);
      setProgressReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, authPending]);

  const favorite = profile.favorite_keys[0];
  const lastSession = sessions[0];
  const goals = LEARNING_GOALS.filter((goal) => profile.learning_goals.includes(goal.value));
  const practicedKeys = stats.filter((stat) => stat.dimension === "key").slice(0, 6);
  const greeting = profile.display_name ? `Hallo ${profile.display_name}` : "Dashboard";
  const ranked = useMemo(() => rankExercises(exercises), [exercises]);
  const nextExercise = nextOpenExercise(ranked, new Set(completed), true);
  const practice = resolveDashboardPractice({
    templates,
    sessions,
    favoriteKeyId: favorite,
  });
  const practiceKeyLabel = formatKey(practice.key, naming);
  const practiceChords = practice.progression
    ? progressionChordLine(practice.progression.content, practice.key, naming)
    : null;

  return (
    <>
      <GuideDialog
        open={!profile.onboarded_at}
        busy={markGuided.isPending}
        onContinue={() => {
          if (!profile.onboarded_at && !markGuided.isPending) markGuided.mutate();
        }}
      />
      <PageHeader
        title={greeting}
        lead={fieldText(
          page,
          "lead",
          "Drei Bereiche mit je 30 Übungen. Theorie erklärt das Griffbrett, Komposition schreibt den Tab.",
        )}
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <Button asChild className="h-11">
          <Link to="/">Übungen</Link>
        </Button>
        <Button asChild variant="secondary" className="h-11">
          <Link to="/theorie">Theorie</Link>
        </Button>
        <Button asChild variant="secondary" className="h-11">
          <Link to="/komposition">Komposition</Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Panel title="Akkordfolge" hint="30 Übungen · Level 1–10">
          <p className="text-sm text-muted-foreground">Zielton, Lick und Solo über echte Akkorde.</p>
        </Panel>
        <Panel title="Skala" hint="30 Übungen · Level 1–10">
          <p className="text-sm text-muted-foreground">Töne finden, Lagen spielen, Muster verbinden.</p>
        </Panel>
        <Panel title="Akkorde" hint="30 Übungen · Level 1–10">
          <p className="text-sm text-muted-foreground">Griffe halten, wechseln und als Arpeggio spielen.</p>
        </Panel>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel title="Weiter üben">
          {authPending || !progressReady ? (
            <p className="text-sm text-muted-foreground">Übung wird geladen …</p>
          ) : nextExercise ? (
            <>
              <p className="font-display text-2xl font-semibold">{nextExercise.title}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Level {nextExercise.level}. Die Schritte startest du auf der Übungsseite.
              </p>
              <Button asChild className="mt-4 h-11">
                <Link to="/">Zur Übung</Link>
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Alle vorhandenen Übungen sind abgehakt.</p>
          )}
        </Panel>

        <Panel title="Letzte Akkordfolge" hint="Tonart, Modus und Akkorde gehören zusammen.">
          {practice.progression ? (
            <>
              <p className="font-display text-2xl font-semibold">
                {progressionRomanLabel(practice.progression.content)} ·{" "}
                {practice.progression.content.mode === "major" ? "Dur" : "Moll"}
              </p>
              <p className="mt-2 text-sm">
                {practiceKeyLabel}
                {practiceChords ? ` · ${practiceChords}` : ""}
              </p>
              <Button asChild className="mt-4 h-11">
                <Link
                  to="/"
                  search={{
                    t: practice.progression.template.id,
                    k: keyId(practice.key),
                  }}
                >
                  Folge öffnen
                </Link>
              </Button>
            </>
          ) : (
            <StateMessage
              title="Noch keine Vorlagen"
              text="Auf der Übungsseite kannst du eine eigene Folge eingeben."
            >
              <Button asChild>
                <Link to="/">Zu den Übungen</Link>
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
            <a href="#profil">Profil anpassen</a>
          </Button>
        </Panel>

        <Panel title="Fortschritt">
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch keine Übung eingetragen.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {sessions.slice(0, 5).map((session) => {
                const sessionKey = parseKeyId(session.key);
                return (
                  <li
                    key={session.id}
                    className="flex justify-between gap-3 border-b border-border py-2 last:border-0"
                  >
                    <span>
                      {session.title ?? "Übung"}
                      {sessionKey ? ` · ${formatKey(sessionKey, naming)}` : ""}
                    </span>
                    <span className="shrink-0 font-mono text-muted-foreground">
                      {session.tempo_bpm} BPM ·{" "}
                      {session.duration_seconds < 60
                        ? `${session.duration_seconds} s`
                        : `${Math.round(session.duration_seconds / 60)} min`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {lastSession && (
            <p className="mt-3 text-xs text-muted-foreground">
              Zuletzt geübt: {new Date(lastSession.created_at).toLocaleString("de-DE")}
            </p>
          )}
          <div className="mt-4">
            <p className="text-sm font-semibold">Ziele</p>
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
                Geübte Tonarten:{" "}
                {practicedKeys
                  .map((stat) => {
                    const parsed = parseKeyId(stat.dimension_value);
                    return parsed ? formatKey(parsed, naming) : stat.dimension_value;
                  })
                  .join(", ")}
              </p>
            )}
          </div>
        </Panel>
      </div>

      <div id="profil" className="mt-8 scroll-mt-20">
        <ProfileSettings />
      </div>
    </>
  );
}
