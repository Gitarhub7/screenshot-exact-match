import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel, StateMessage } from "@/components/music/controls";
import { templatesQuery } from "@/lib/data";
import {
  customProgressionTitle,
  progressionChordLine,
  progressionRomanLabel,
  relativeAxisHint,
} from "@/lib/progressions";
import type { SavedProgression } from "@/lib/saved-progressions";
import { progressionTemplates } from "@/lib/templates";
import { encodeProgression } from "@/lib/workspace-params";
import type { WorkspaceSearch } from "@/lib/workspace-search";
import { progressionFromSymbols } from "@/music/core/progression";
import { type Naming, keyFromPc, keyId } from "@/music/core/theory";

/** Overview of all chord progressions, opened from the practice page. */
export function AllProgressions({
  open,
  onOpenChange,
  onPick,
  saved,
  naming,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (choice: Pick<WorkspaceSearch, "t" | "c" | "k">) => void;
  saved: SavedProgression[];
  naming: Naming;
}) {
  const { data } = useSuspenseQuery(templatesQuery);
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
    onPick({ c: encodeProgression(result.value.content), k: keyId(result.value.key) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto p-4 sm:max-w-3xl sm:p-6"
        onOpenAutoFocus={(event) => {
          // Focusing the text field would open the on-screen keyboard over the list.
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="font-display text-2xl">Alle Akkordfolgen</DialogTitle>
          <DialogDescription>
            Wähle eine Folge – du bekommst sie in jeder Tonart als Basis, Aufgepeppt und Profi.
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0">
          <Panel
            className="mb-5 p-3 sm:p-4"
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
              <span role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </span>
            )}
          </Panel>
          {saved.length > 0 && (
            <section className="mb-5">
              <h3 className="mb-2 font-display text-xl font-semibold">Gespeichert</h3>
              <ul className="divide-y divide-border rounded-xl border border-border bg-card/70">
                {saved.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() =>
                        onPick({ c: encodeProgression(entry.content), k: entry.keyId })
                      }
                      className="flex w-full cursor-pointer flex-col gap-1 text-left px-3 py-3 transition-colors hover:bg-accent/50 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-4"
                    >
                      <span className="block min-w-0">
                        <span className="block font-display text-lg font-semibold">
                          {entry.title}
                        </span>
                        <span className="block mt-0.5 text-sm text-muted-foreground">
                          {progressionRomanLabel(entry.content)} ·{" "}
                          {entry.content.mode === "major" ? "Dur" : "Moll"}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-primary">Öffnen</span>
                    </button>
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
                    <h3 className="mb-2 font-display text-xl font-semibold">
                      {mode === "major" ? "Dur" : "Moll"}
                    </h3>
                    <ul className="divide-y divide-border rounded-xl border border-border bg-card/70">
                      {group.map(({ template, content }) => {
                        const chords = progressionChordLine(content, previewKey, naming);
                        const axisHint = relativeAxisHint(content);
                        const customTitle = customProgressionTitle(template.title, content);
                        return (
                          <li key={template.id}>
                            <button
                              type="button"
                              onClick={() => onPick({ t: template.id })}
                              className="flex w-full cursor-pointer flex-col gap-1 text-left px-3 py-3 transition-colors hover:bg-accent/50 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-4"
                            >
                              <span className="block min-w-0">
                                {customTitle && (
                                  <span className="block text-sm font-semibold">{customTitle}</span>
                                )}
                                <span className="block font-display text-lg font-semibold">
                                  {progressionRomanLabel(content)} ·{" "}
                                  {mode === "major" ? "Dur" : "Moll"}
                                </span>
                                <span className="block mt-0.5 font-medium">{chords}</span>
                                <span className="block mt-0.5 text-sm text-muted-foreground">
                                  {template.description}
                                </span>
                                {axisHint && (
                                  <span className="block mt-1 text-xs text-muted-foreground">
                                    {axisHint}
                                  </span>
                                )}
                              </span>
                              <span className="shrink-0 text-sm font-semibold text-primary">
                                Öffnen
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
