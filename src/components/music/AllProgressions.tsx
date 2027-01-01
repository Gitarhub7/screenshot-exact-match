import { useEffect, useState } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Panel, StateMessage } from "@/components/music/controls";
import { OwnProgressionEditor } from "@/components/music/OwnProgressionEditor";
import { useGuitar } from "@/hooks/use-guitar";
import { authUserQuery, templatesQuery } from "@/lib/data";
import {
  contentFromDraft,
  draftFromContent,
  ownPracticeSearch,
  sequenceKey,
  type OwnSequenceDraft,
} from "@/lib/own-progression";
import {
  customProgressionTitle,
  progressionChordLine,
  progressionRomanLabel,
} from "@/lib/progressions";
import { loadSavedCompositions, type SavedComposition } from "@/lib/saved-compositions";
import {
  persistProgression,
  type SavedProgression,
  type SavedProgressionPatch,
} from "@/lib/saved-progressions";
import { progressionTemplates } from "@/lib/templates";
import { encodeProgression } from "@/lib/workspace-params";
import type { WorkspaceSearch } from "@/lib/workspace-search";
import { type Naming, keyFromPc, keyId, notePc, parseKeyId } from "@/music/core/theory";

function savedChordLine(entry: SavedProgression, naming: Naming): string {
  const parsed = parseKeyId(entry.keyId);
  const key = parsed
    ? keyFromPc(notePc(parsed.tonic), entry.content.mode)
    : keyFromPc(entry.content.mode === "major" ? 0 : 9, entry.content.mode);
  return progressionChordLine(entry.content, key, naming);
}

/** Overview of all chord progressions, opened from the practice page. */
export function AllProgressions({
  open,
  onOpenChange,
  onPick,
  saved,
  naming,
  maxFret,
  showSpecialModes,
  onSaved,
  onEdit,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (choice: Pick<WorkspaceSearch, "t" | "c" | "k" | "m">) => void;
  saved: SavedProgression[];
  naming: Naming;
  maxFret: number;
  showSpecialModes: boolean;
  onSaved?: () => Promise<void> | void;
  onEdit?: (entry: SavedProgression, patch: SavedProgressionPatch) => Promise<void>;
  onDelete?: (entry: SavedProgression) => Promise<void>;
}) {
  const { data } = useSuspenseQuery(templatesQuery);
  const { data: user } = useQuery(authUserQuery);
  const { guitarType } = useGuitar();
  const templates = progressionTemplates(data);
  const [savedChords, setSavedChords] = useState<SavedComposition[]>([]);
  const [editing, setEditing] = useState<SavedProgression | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavedProgression | null>(null);
  const [busy, setBusy] = useState(false);
  const [editorKey, setEditorKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    setSavedChords(loadSavedCompositions(user?.id));
  }, [open, user?.id]);

  function startEdit(entry: SavedProgression) {
    setEditing(entry);
    setEditError(null);
  }

  async function saveOwn(draft: OwnSequenceDraft, existing?: SavedProgression) {
    const content = contentFromDraft(draft);
    if (!content) return;
    const key = sequenceKey(draft.tonicPc, draft.mode);
    const title = draft.title.trim() || progressionChordLine(content, key, naming);
    setBusy(true);
    try {
      if (existing && onEdit) {
        await onEdit(existing, { title, content, keyId: keyId(key) });
        setEditing(null);
      } else {
        const stored = await persistProgression(user?.id, {
          title,
          content,
          keyId: keyId(key),
        });
        await onSaved?.();
        onPick({ c: encodeProgression(stored.content), k: stored.keyId, m: draft.meter });
        setEditorKey((value) => value + 1);
      }
    } catch (cause) {
      setEditError(cause instanceof Error ? cause.message : "Speichern fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  function openOwn(draft: OwnSequenceDraft) {
    const content = contentFromDraft(draft);
    if (!content) return;
    const key = sequenceKey(draft.tonicPc, draft.mode);
    onPick(ownPracticeSearch(content, key, draft.meter));
  }

  async function confirmDelete() {
    if (!pendingDelete || !onDelete) return;
    setBusy(true);
    try {
      await onDelete(pendingDelete);
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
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
              hint="Vier Platzhalter, mindestens zwei und höchstens zwölf Akkorde. Die Tonart folgt der Übung."
            >
              <OwnProgressionEditor
                key={editorKey}
                naming={naming}
                maxFret={maxFret}
                guitarType={guitarType}
                showSpecialModes={showSpecialModes}
                savedChords={savedChords}
                busy={busy}
                onSave={(draft) => saveOwn(draft)}
                onOpen={openOwn}
              />
            </Panel>
            {saved.length > 0 && (
              <section className="mb-5">
                <h3 className="mb-2 font-display text-xl font-semibold">Gespeichert</h3>
                <ul className="divide-y divide-border rounded-xl border border-border bg-card/70">
                  {saved.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onPick({ c: encodeProgression(entry.content), k: entry.keyId })
                        }
                        className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 text-left transition-colors hover:text-primary"
                      >
                        <span className="block font-display text-lg font-semibold">
                          {entry.title}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          {progressionRomanLabel(entry.content)} ·{" "}
                          {entry.content.mode === "major" ? "Dur" : "Moll"}
                        </span>
                        <span className="block text-sm font-medium">
                          {savedChordLine(entry, naming)}
                        </span>
                      </button>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          className="h-10"
                          onClick={() =>
                            onPick({ c: encodeProgression(entry.content), k: entry.keyId })
                          }
                        >
                          Öffnen
                        </Button>
                        {onEdit && (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10"
                            onClick={() => startEdit(entry)}
                          >
                            Bearbeiten
                          </Button>
                        )}
                        {onDelete && (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10"
                            onClick={() => setPendingDelete(entry)}
                          >
                            Löschen
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {templates.length === 0 ? (
              <StateMessage
                title="Noch keine Vorlagen"
                text="Es sind keine Akkordfolgen hinterlegt. Lege oben deine eigene Folge an."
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
                                    <span className="block text-sm font-semibold">
                                      {customTitle}
                                    </span>
                                  )}
                                  <span className="block font-display text-lg font-semibold">
                                    {progressionRomanLabel(content)} ·{" "}
                                    {mode === "major" ? "Dur" : "Moll"}
                                  </span>
                                  <span className="block mt-0.5 font-medium">{chords}</span>
                                  <span className="block mt-0.5 text-sm text-muted-foreground">
                                    {template.description}
                                  </span>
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

      <Dialog open={editing !== null} onOpenChange={(next) => !next && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Akkordfolge bearbeiten</DialogTitle>
            <DialogDescription>
              Text, Grundton, Modus und die Platzhalter der gespeicherten Folge ändern.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <OwnProgressionEditor
              naming={naming}
              maxFret={maxFret}
              guitarType={guitarType}
              showSpecialModes={showSpecialModes}
              savedChords={savedChords}
              initial={draftFromContent(editing.content, editing.keyId, editing.title)}
              busy={busy}
              onSave={(draft) => saveOwn(draft, editing)}
            />
          )}
          {editError && (
            <p role="alert" className="text-sm text-destructive">
              {editError}
            </p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(next) => !next && setPendingDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Akkordfolge löschen</DialogTitle>
            <DialogDescription>
              {pendingDelete
                ? `„${pendingDelete.title}“ wird aus deinen gespeicherten Folgen entfernt.`
                : "Diese gespeicherte Folge wird entfernt."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setPendingDelete(null)}>
              Abbrechen
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void confirmDelete()}
            >
              Löschen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
