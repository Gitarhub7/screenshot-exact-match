import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { levelRingColor } from "@/lib/exercises";
import type { FretboardExercise } from "@/lib/fretboard-exercises";

export function FretboardExerciseCard({
  exercise,
  done,
  highlighted,
  active,
  onStart,
  onDone,
}: {
  exercise: FretboardExercise;
  done: boolean;
  highlighted: boolean;
  active: boolean;
  onStart: () => void;
  onDone: () => void;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const remaining = exercise.steps.filter((_, index) => !checked[`${exercise.id}:${index}`]).length;
  const allChecked = remaining === 0;

  return (
    <li
      className={
        highlighted
          ? "rounded-xl border border-primary bg-accent/30 p-4"
          : "rounded-xl border border-border bg-card/40 p-4"
      }
    >
      <div className="flex items-start gap-3">
        <span
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-[3px] text-sm font-bold"
          style={{ borderColor: levelRingColor(exercise.level) }}
          aria-label={`Level ${exercise.level}`}
        >
          {exercise.level}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold">{exercise.title}</h3>
            {done && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
                <Check className="size-4" /> Geschafft
              </span>
            )}
            {highlighted && !done && (
              <span className="text-sm font-semibold text-primary">Als Nächstes</span>
            )}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{exercise.instruction}</p>
          <div className="mt-3">
            <Button className="h-11" variant={active ? "secondary" : "default"} onClick={onStart}>
              {active ? "Übung läuft" : "Übung starten"}
            </Button>
          </div>
          {active ? (
            <>
              <p className="mt-3 text-xs text-muted-foreground">
                Hake die Schritte ab, wenn du sie gespielt hast.
              </p>
              <ol className="mt-2 space-y-2">
                {exercise.steps.map((step, index) => {
                  const id = `${exercise.id}:${index}`;
                  return (
                    <li key={id} className="flex min-h-9 items-start gap-3">
                      <Checkbox
                        id={id}
                        className="mt-0.5 size-5"
                        checked={done || checked[id] === true}
                        disabled={done}
                        onCheckedChange={(value) =>
                          setChecked((state) => ({ ...state, [id]: value === true }))
                        }
                      />
                      <Label htmlFor={id} className="text-sm font-normal leading-snug">
                        {step}
                      </Label>
                    </li>
                  );
                })}
              </ol>
              {!done && (
                <Button
                  variant="secondary"
                  className="mt-3 h-11"
                  disabled={!allChecked}
                  onClick={onDone}
                >
                  {allChecked ? "Übung abschließen" : "Erst alle Schritte abhaken"}
                </Button>
              )}
            </>
          ) : (
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              {exercise.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </li>
  );
}
