import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Chip,
  FavoriteKeyPicker,
  GuitarTypeSwitch,
  PageHeader,
  Panel,
  Segmented,
  StateMessage,
} from "@/components/music/controls";
import { APP_NAME } from "@/config/app";
import { errorMessage, profileLoopSettings, profileQuery, updateProfile } from "@/lib/data";
import { loopSettingsPatch, type LoopSettings } from "@/lib/loop-settings";
import { readShowSpecialModes, writeShowSpecialModes } from "@/lib/special-modes";
import { LEARNING_GOALS, SKILL_LEVELS } from "@/lib/templates";
import { resolveNaming } from "@/music/core/theory";
import {
  GUITAR_TYPES,
  MAX_MAX_FRET,
  MIN_MAX_FRET,
  type GuitarType,
  clampMaxFret,
  isGuitarType,
} from "@/music/guitar/fretboard";

export const Route = createFileRoute("/_authenticated/profil")({
  head: () => ({ meta: [{ title: `Profil – ${APP_NAME}` }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery),
  component: ProfilePage,
  errorComponent: () => (
    <StateMessage
      title="Das Profil konnte nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
});

function ProfilePage() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState(profile.display_name ?? "");
  const [guitar, setGuitar] = useState<GuitarType>(
    isGuitarType(profile.guitar_type) ? profile.guitar_type : "western",
  );
  const [maxFret, setMaxFret] = useState(clampMaxFret(profile.max_fret));
  const [naming, setNaming] = useState<"german" | "international">(
    resolveNaming(profile.note_naming),
  );
  const [skill, setSkill] = useState(profile.skill_level ?? "");
  const [goals, setGoals] = useState<string[]>(profile.learning_goals);
  const [keys, setKeys] = useState<string[]>(profile.favorite_keys);
  const [loop, setLoop] = useState<LoopSettings>(() => profileLoopSettings(profile));
  const [savedLoop, setSavedLoop] = useState<LoopSettings>(() => profileLoopSettings(profile));
  const [showSpecialModes, setShowSpecialModes] = useState(() => readShowSpecialModes(profile));
  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
  const dirty =
    displayName !== (profile.display_name ?? "") ||
    guitar !== (isGuitarType(profile.guitar_type) ? profile.guitar_type : "western") ||
    maxFret !== clampMaxFret(profile.max_fret) ||
    naming !== resolveNaming(profile.note_naming) ||
    skill !== (profile.skill_level ?? "") ||
    goals.join("|") !== profile.learning_goals.join("|") ||
    keys.join("|") !== profile.favorite_keys.join("|") ||
    JSON.stringify(loop) !== JSON.stringify(savedLoop) ||
    showSpecialModes !== readShowSpecialModes(profile);

  const save = useMutation({
    mutationFn: async () => {
      const patch = {
        display_name: displayName.trim() || null,
        guitar_type: guitar,
        max_fret: clampMaxFret(maxFret),
        note_naming: naming,
        skill_level: skill || null,
        learning_goals: goals,
        favorite_keys: keys,
        ...loopSettingsPatch(loop),
      };
      try {
        return await updateProfile({ ...patch, show_special_modes: showSpecialModes });
      } catch (error) {
        const message = errorMessage(error);
        if (!/show_special_modes|schema cache|column/i.test(message)) throw error;
        writeShowSpecialModes(showSpecialModes);
        return updateProfile(patch);
      }
    },
    onSuccess: async (updated) => {
      setSavedLoop(loop);
      writeShowSpecialModes(showSpecialModes);
      queryClient.setQueryData(profileQuery.queryKey, updated);
      queryClient.setQueryData(["profile", "optional"], updated);
      toast.success("Profil gespeichert.");
    },
    onError: (error) => toast.error(`Speichern fehlgeschlagen: ${errorMessage(error)}`),
  });

  return (
    <>
      <PageHeader
        title="Profil"
        lead="Gitarrentyp, höchster Bund, Schreibweise, Ziele und Lieblingstonarten gelten für alle Übungen."
      />
      <div className="space-y-5">
        <Panel title="Name">
          <Label htmlFor="display-name">Anzeigename</Label>
          <Input
            id="display-name"
            className="mt-1.5 h-11 max-w-md"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={60}
          />
        </Panel>

        <Panel
          title="Gitarre und höchster Bund"
          hint="Westerngitarre startet bei 15, E-Gitarre bei 22. Du kannst den Wert danach frei setzen."
        >
          <GuitarTypeSwitch
            value={guitar}
            onChange={(next) => {
              setGuitar(next);
              setMaxFret(GUITAR_TYPES[next].defaultMaxFret);
            }}
          />
          <div className="mt-5 max-w-md space-y-2">
            <Label htmlFor="max-fret">Höchster Bund: {maxFret}</Label>
            <Slider
              id="max-fret"
              min={MIN_MAX_FRET}
              max={MAX_MAX_FRET}
              step={1}
              value={[maxFret]}
              onValueChange={(value) => setMaxFret(clampMaxFret(value[0] ?? maxFret))}
            />
            <p className="text-xs text-muted-foreground">
              Erlaubt sind {MIN_MAX_FRET} bis {MAX_MAX_FRET}. Kein Griff und keine Lage geht darüber
              hinaus.
            </p>
          </div>
        </Panel>

        <Panel
          title="Spezielle Modi"
          hint="Dorisch, Phrygisch, Lydisch, Mixolydisch, Lokrisch und Melodisch Moll sowie die Akkorde mMaj7 und maj7#11 bleiben sonst ausgeblendet."
        >
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={showSpecialModes}
              onChange={(event) => setShowSpecialModes(event.target.checked)}
            />
            Spezielle Modi und entsprechende Akkorde einblenden
          </label>
        </Panel>

        <Panel title="Notenschreibweise">
          <Segmented
            label="Schreibweise"
            value={naming}
            onChange={setNaming}
            options={[
              { value: "international", label: "International: B und Bb" },
              {
                value: "german",
                label: "Deutsch: H und B",
                hint: "H ist das internationale B, B ist Bb",
              },
            ]}
          />
        </Panel>

        <Panel title="Niveau">
          <Segmented
            label="Niveau"
            value={skill}
            onChange={setSkill}
            options={SKILL_LEVELS.map((entry) => ({
              value: entry.value,
              label: entry.label,
              hint: entry.hint,
            }))}
          />
        </Panel>

        <Panel title="Ziele" hint="Mehrfachauswahl: du kannst mehrere Ziele gleichzeitig wählen.">
          <div className="flex flex-wrap gap-1.5">
            {LEARNING_GOALS.map((goal) => (
              <Chip
                key={goal.value}
                active={goals.includes(goal.value)}
                onClick={() => setGoals(toggle(goals, goal.value))}
              >
                {goal.label}
              </Chip>
            ))}
          </div>
        </Panel>

        <Panel
          title="Lieblingstonarten"
          hint="Dur und Moll getrennt, in der gewählten Schreibweise."
        >
          <FavoriteKeyPicker value={keys} onChange={setKeys} naming={naming} />
        </Panel>

        <Panel
          title="Begleitloop Einstellungen"
          hint="Diese Werte gelten für den Begleitloop auf der Übungsseite."
        >
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-0.5 text-[11px] text-muted-foreground">
              Takte
              <select
                aria-label="Takte"
                className="h-9 rounded-md border border-input bg-background px-2 text-sm font-semibold text-foreground"
                value={loop.barsPerChord}
                onChange={(event) =>
                  setLoop((state) => ({
                    ...state,
                    barsPerChord: Number(event.target.value) === 2 ? 2 : 1,
                  }))
                }
              >
                <option value={1}>1 / Akkord</option>
                <option value={2}>2 / Akkord</option>
              </select>
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-muted-foreground">
              Einzähler
              <select
                aria-label="Einzähler"
                className="h-9 rounded-md border border-input bg-background px-2 text-sm font-semibold text-foreground"
                value={loop.countInBars}
                onChange={(event) =>
                  setLoop((state) => ({ ...state, countInBars: Number(event.target.value) }))
                }
              >
                <option value={0}>Aus</option>
                <option value={1}>1 Takt</option>
                <option value={2}>2 Takte</option>
              </select>
            </label>
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={loop.beat}
                onChange={(event) => setLoop((state) => ({ ...state, beat: event.target.checked }))}
              />
              Beat
            </label>
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={loop.chords}
                onChange={(event) =>
                  setLoop((state) => ({ ...state, chords: event.target.checked }))
                }
              />
              Akkorde
            </label>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Standard: 1 Takt pro Akkord, Beat aus, Akkorde ein, Einzähler 1 Takt.
          </p>
        </Panel>

        <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 -mx-4 border-t border-border bg-background/95 px-4 py-3 md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-0">
          {dirty && (
            <p className="mb-2 text-sm text-warning">
              Ungespeicherte Änderungen. Speichere, bevor du die Seite verlässt.
            </p>
          )}
          <Button
            className="h-12 w-full px-8 sm:w-auto"
            disabled={save.isPending}
            onClick={() => save.mutate()}
          >
            {save.isPending ? "Wird gespeichert …" : "Profil speichern"}
          </Button>
        </div>
      </div>
    </>
  );
}
