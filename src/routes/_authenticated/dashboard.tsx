import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BookOpen, Guitar, Layers, Music2, PenLine, Target } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, StateMessage } from "@/components/music/controls";
import { GuideDialog } from "@/components/music/GuideDialog";
import { ProfileSettings } from "@/components/music/ProfileSettings";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import { useHydrated } from "@/hooks/use-hydrated";
import { areaProgress, resolveDashboardPractice } from "@/lib/dashboard";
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
import { exercisesForCategory, fretboardExercisesFromCatalog } from "@/lib/exercise-catalog";
import { loadCompletedFretboardExercises } from "@/lib/fretboard-exercises";
import { nextOpenExercise, rankExercises, loadCompletedExercises } from "@/lib/exercises";
import { progressionChordLine, progressionRomanLabel } from "@/lib/progressions";
import {
  compositionSearch,
  loadSavedCompositions,
  type SavedComposition,
} from "@/lib/saved-compositions";
import { LEARNING_GOALS } from "@/lib/templates";
import { THEORY_AREAS, visibleTheoryChapters } from "@/lib/theory-curriculum";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";
import { pageContentQuery } from "@/lib/page-content-store";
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
      context.queryClient.ensureQueryData(pageContentQuery("dashboard")),
      context.queryClient.ensureQueryData(pageContentQuery("profil")),
    ]),
  component: Dashboard,
  errorComponent: () => (
    <StateMessage
      title="Die Übersicht konnte nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
});

const AREAS = [
  {
    id: "akkordfolge",
    title: "Akkordfolge",
    text: "Zielton, Lick und Solo über echte Akkorde.",
    image: "/dashboard/akkordfolge.jpg",
    icon: Target,
    search: {},
    tone: "amber",
  },
  {
    id: "skala",
    title: "Skala",
    text: "Töne finden, Lagen spielen, Muster verbinden.",
    image: "/dashboard/skala.jpg",
    icon: Layers,
    search: { bereich: "skala" as const },
    tone: "copper",
  },
  {
    id: "akkorde",
    title: "Akkorde",
    text: "Griffe halten, wechseln und als Arpeggio spielen.",
    image: "/dashboard/akkorde.jpg",
    icon: Guitar,
    search: { bereich: "akkorde" as const },
    tone: "moss",
  },
] as const;

function ProgressMeter({
  label,
  completed,
  total,
}: {
  label: string;
  completed: number;
  total: number;
}) {
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-muted-foreground">
          {completed}/{total}
        </span>
      </div>
      <div
        className="dashboard-meter"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={completed}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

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
  const [fretboardDone, setFretboardDone] = useState<string[]>([]);
  const [progressReady, setProgressReady] = useState(false);
  const [library, setLibrary] = useState<SavedComposition[]>([]);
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
    void Promise.all([
      loadCompletedExercises(user?.id ?? null),
      loadCompletedFretboardExercises(user?.id ?? null),
    ]).then(([practiceIds, fretboardIds]) => {
      if (cancelled) return;
      setCompleted(practiceIds);
      setFretboardDone(fretboardIds);
      setProgressReady(true);
    });
    setLibrary(loadSavedCompositions(user?.id));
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
  const scaleExercises = useMemo(
    () => fretboardExercisesFromCatalog(exercises, "fretboard_scale"),
    [exercises],
  );
  const chordExercises = useMemo(
    () => fretboardExercisesFromCatalog(exercises, "fretboard_chord"),
    [exercises],
  );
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
  const progressionProgress = areaProgress(
    completed,
    ranked.map((exercise) => exercise.id),
  );
  const scaleProgress = areaProgress(
    fretboardDone,
    scaleExercises.map((exercise) => exercise.id),
  );
  const chordProgress = areaProgress(
    fretboardDone,
    chordExercises.map((exercise) => exercise.id),
  );
  const areaCounts = {
    akkordfolge: exercisesForCategory(exercises, "progression").length,
    skala: scaleExercises.length,
    akkorde: chordExercises.length,
  };
  const areaMeters = {
    akkordfolge: progressionProgress,
    skala: scaleProgress,
    akkorde: chordProgress,
  };

  return (
    <div className="dashboard-shell">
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
          "Drei Bereiche mit Übungen von Level 1 bis 10. Theorie erklärt das Griffbrett, Komposition schreibt den Tab.",
        )}
      />

      <Panel title="Eigene Bibliothek" hint="Gespeicherte Licks, Riffs, Solos, Akkorde und Songs aus der Komposition." className="mb-5 dashboard-panel">
        {library.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Noch keine eigenen Tabs. In der Komposition speicherst du Lick, Riff, Solo, Akkord oder Song.
          </p>
        ) : (
          <ul className="space-y-2">
            {library.slice(0, 8).map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {item.title}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {item.kind === "akkord"
                      ? "Akkord"
                      : item.kind === "solo"
                        ? "Solo"
                        : item.kind === "riff"
                          ? "Riff"
                          : item.kind === "song"
                            ? "Song"
                            : "Lick"}
                  </span>
                </span>
                <Button asChild variant="secondary" className="h-10">
                  <a href={compositionSearch(item.kind, item.id)}>Öffnen</a>
                </Button>
              </li>
            ))}
          </ul>
        )}
        <Button asChild variant="secondary" className="mt-4 h-11">
          <Link to="/komposition">Zur Komposition</Link>
        </Button>
      </Panel>

      <div className="grid gap-4 md:grid-cols-3">
        {AREAS.map((area) => {
          const Icon = area.icon;
          const meter = areaMeters[area.id];
          return (
            <Link
              key={area.id}
              to="/"
              search={area.search}
              className={`dashboard-card dashboard-card-${area.tone}`}
            >
              <div className="dashboard-card-body">
                <p className="flex items-center gap-2 font-display text-xl font-semibold">
                  <Icon className="size-5 text-primary" aria-hidden />
                  {area.title}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{area.text}</p>
                <p className="mt-3 text-xs font-medium tracking-wide text-primary/90">
                  {areaCounts[area.id]} Übungen · Level 1–10
                </p>
                <div className="mt-3">
                  <ProgressMeter
                    label={`${area.title} Fortschritt`}
                    completed={progressReady ? meter.completed : 0}
                    total={meter.total}
                  />
                </div>
              </div>
              <img src={area.image} alt="" className="dashboard-card-photo" />
            </Link>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Link to="/theorie" className="dashboard-card dashboard-card-amber">
          <div className="dashboard-card-body">
            <p className="flex items-center gap-2 font-display text-xl font-semibold">
              <BookOpen className="size-5 text-primary" aria-hidden />
              Theorie
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Griffbrett, Tonleiter, Akkorde und Spielen in kurzen Kapiteln.
            </p>
            <p className="mt-3 text-xs font-medium tracking-wide text-primary/90">
              {visibleTheoryChapters(false).length} Kapitel · {THEORY_AREAS.length} Lernbereiche
            </p>
          </div>
          <img src="/dashboard/theorie.jpg" alt="" className="dashboard-card-photo" />
        </Link>
        <Link to="/komposition" className="dashboard-card dashboard-card-copper">
          <div className="dashboard-card-body">
            <p className="flex items-center gap-2 font-display text-xl font-semibold">
              <PenLine className="size-5 text-primary" aria-hidden />
              Komposition
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Eigene Licks, Riffs, Solos, Akkorde und Songs schreiben und in der Bibliothek öffnen.
            </p>
            <p className="mt-3 text-xs font-medium tracking-wide text-primary/90">
              {library.length} gespeicherte Tabs
            </p>
          </div>
          <img src="/dashboard/komposition.jpg" alt="" className="dashboard-card-photo" />
        </Link>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel title="Weiter üben" className="dashboard-panel">
          {authPending || !progressReady ? (
            <p className="text-sm text-muted-foreground">Übung wird geladen …</p>
          ) : nextExercise ? (
            <>
              <p className="flex items-center gap-2 font-display text-2xl font-semibold">
                <Music2 className="size-5 text-primary" aria-hidden />
                {nextExercise.title}
              </p>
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

        <Panel
          title="Letzte Akkordfolge"
          hint="Tonart, Modus und Akkorde gehören zusammen."
          className="dashboard-panel"
        >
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
        <Panel
          title="Dein Setup"
          hint="Diese Grenzen gelten für jede Übung."
          className="dashboard-panel"
        >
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

        <Panel title="Fortschritt" className="dashboard-panel">
          <div className="space-y-3">
            <ProgressMeter
              label="Akkordfolge"
              completed={progressReady ? progressionProgress.completed : 0}
              total={progressionProgress.total}
            />
            <ProgressMeter
              label="Skala"
              completed={progressReady ? scaleProgress.completed : 0}
              total={scaleProgress.total}
            />
            <ProgressMeter
              label="Akkorde"
              completed={progressReady ? chordProgress.completed : 0}
              total={chordProgress.total}
            />
          </div>
          {sessions.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Noch keine Übung eingetragen.</p>
          ) : (
            <ul className="mt-4 space-y-2 text-sm">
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
    </div>
  );
}
