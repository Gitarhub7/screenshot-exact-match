import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { GuitarTypeSwitch, Segmented } from "@/components/music/controls";
import { APP_NAME } from "@/config/app";
import { errorMessage, profileQuery, updateProfile } from "@/lib/data";
import { LEARNING_GOALS, SKILL_LEVELS } from "@/lib/templates";
import { allKeys, formatNote, keyId } from "@/music/core/theory";
import { GUITAR_TYPES, type GuitarType, isGuitarType } from "@/music/guitar/fretboard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: `Einrichten – ${APP_NAME}` }, { name: "robots", content: "noindex" }] }),
  component: Onboarding,
});

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary hover:border-primary/60",
      )}
    >
      {children}
    </button>
  );
}

function Onboarding() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [guitar, setGuitar] = useState<GuitarType>(isGuitarType(profile.guitar_type) ? profile.guitar_type : "western");
  const [skill, setSkill] = useState(profile.skill_level ?? "");
  const [goals, setGoals] = useState<string[]>(profile.learning_goals);
  const [keys, setKeys] = useState<string[]>(profile.favorite_keys);
  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const save = useMutation({
    mutationFn: (skip: boolean) =>
      updateProfile({
        guitar_type: guitar,
        max_fret: GUITAR_TYPES[guitar].defaultMaxFret,
        onboarded_at: new Date().toISOString(),
        ...(skip ? {} : { skill_level: skill || null, learning_goals: goals, favorite_keys: keys }),
      }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(profileQuery.queryKey, updated);
      await navigate({ to: "/dashboard", replace: true });
    },
    onError: (error) => toast.error(`Speichern fehlgeschlagen: ${errorMessage(error)}`),
  });

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <Logo />
      <h1 className="mt-8 text-3xl font-semibold sm:text-4xl">Vier kurze Fragen – dann spielst du.</h1>
      <p className="mt-2 text-muted-foreground">Nur die Gitarre ist wichtig, alles andere kannst du überspringen und später im Profil ändern.</p>

      <div className="mt-8 space-y-8">
        <section>
          <h2 className="text-xl font-semibold">1 · Welche Gitarre spielst du?</h2>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">Damit keine Übung höher geht, als dein Griffbrett es bequem erlaubt.</p>
          <GuitarTypeSwitch value={guitar} onChange={setGuitar} />
          <p className="mt-2 text-xs text-muted-foreground">{GUITAR_TYPES[guitar].hint} – im Profil anpassbar.</p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">2 · Wo stehst du?</h2>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">Damit die Vorschläge dich fordern, ohne dich aufzuhalten.</p>
          <Segmented label="Niveau" value={skill} onChange={setSkill} options={SKILL_LEVELS.map((s) => ({ value: s.value, label: s.label, hint: s.hint }))} />
        </section>
        <section>
          <h2 className="text-xl font-semibold">3 · Was willst du erreichen?</h2>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">Damit deine Tagesübung zu deinem Ziel passt. Mehrere möglich.</p>
          <div className="flex flex-wrap gap-1.5">
            {LEARNING_GOALS.map((goal) => (
              <Chip key={goal.value} active={goals.includes(goal.value)} onClick={() => setGoals(toggle(goals, goal.value))}>{goal.label}</Chip>
            ))}
          </div>
        </section>
        <section>
          <h2 className="text-xl font-semibold">4 · In welchen Tonarten spielst du am liebsten?</h2>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">Damit du in vertrauten Tonarten startest und von dort aus neue erschließt.</p>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {allKeys("major").map((key) => (
              <Chip key={keyId(key)} active={keys.includes(keyId(key))} onClick={() => setKeys(toggle(keys, keyId(key)))}>
                {formatNote(key.tonic, "german")}
              </Chip>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button className="h-12 px-8 text-base" disabled={save.isPending} onClick={() => save.mutate(false)}>
          {save.isPending ? "Wird gespeichert …" : "Los geht's"}
        </Button>
        <Button variant="ghost" className="h-12" disabled={save.isPending} onClick={() => save.mutate(true)}>
          Überspringen
        </Button>
      </div>
    </div>
  );
}
