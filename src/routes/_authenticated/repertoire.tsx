import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KeyPicker, PageHeader, Panel, Segmented, StateMessage } from "@/components/music/controls";
import { APP_NAME } from "@/config/app";
import { useGuitar } from "@/hooks/use-guitar";
import {
  deleteRepertoireItem,
  errorMessage,
  repertoireQuery,
  updateRepertoireItem,
  type RepertoireItem,
} from "@/lib/data";
import {
  parseRepertoireContent,
  parseRepertoireParameters,
  repertoirePlaySearch,
} from "@/lib/repertoire";
import { romanNumeral } from "@/music/core/progression";
import { formatKey, keyFromPc, keyId, notePc, parseKeyId } from "@/music/core/theory";
import {
  GUITAR_TYPES,
  availablePositions,
  isGuitarType,
  positionLabel,
} from "@/music/guitar/fretboard";

export const Route = createFileRoute("/_authenticated/repertoire")({
  head: () => ({ meta: [{ title: `Repertoire – ${APP_NAME}` }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(repertoireQuery),
  component: RepertoirePage,
  errorComponent: () => (
    <StateMessage
      title="Das Repertoire konnte nicht geladen werden"
      text="Prüfe deine Verbindung und lade die Seite neu."
    />
  ),
});

function RepertoirePage() {
  const { data: items } = useSuspenseQuery(repertoireQuery);
  const { naming, maxFret, profileGuitar } = useGuitar();
  const queryClient = useQueryClient();
  const [renameItem, setRenameItem] = useState<RepertoireItem | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [editItem, setEditItem] = useState<RepertoireItem | null>(null);
  const [deleteItem, setDeleteItem] = useState<RepertoireItem | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["repertoire"] });

  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      updateRepertoireItem(id, { title }),
    onSuccess: async () => {
      await refresh();
      setRenameItem(null);
      toast.success("Name gespeichert.");
    },
    onError: (error) => toast.error(`Umbenennen fehlgeschlagen: ${errorMessage(error)}`),
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { key?: string; position?: number } }) =>
      updateRepertoireItem(id, patch),
    onSuccess: async () => {
      await refresh();
      toast.success("Eintrag aktualisiert. Das Tempo bleibt unverändert.");
    },
    onError: (error) => toast.error(`Speichern fehlgeschlagen: ${errorMessage(error)}`),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteRepertoireItem(id),
    onSuccess: async () => {
      await refresh();
      setDeleteItem(null);
      toast.success("Eintrag gelöscht.");
    },
    onError: (error) => toast.error(`Löschen fehlgeschlagen: ${errorMessage(error)}`),
  });

  return (
    <>
      <PageHeader
        title="Repertoire"
        lead="Öffnen, umbenennen, transponieren, Lage wechseln oder löschen."
      />
      {items.length === 0 ? (
        <StateMessage
          title="Noch keine Einträge"
          text="Speichere eine Akkordfolge auf der Übungsseite."
        >
          <Button asChild>
            <Link to="/akkordfolgen">Akkordfolge wählen</Link>
          </Button>
        </StateMessage>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const content = parseRepertoireContent(item);
            const parameters = parseRepertoireParameters(item.parameters);
            const key = parseKeyId(item.key);
            return (
              <Panel key={item.id}>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">{item.title}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {key ? formatKey(key, naming) : item.key}
                      {content
                        ? ` · ${content.chords.map((chord) => romanNumeral(chord, content.mode)).join(" – ")}`
                        : ""}
                      {` · ${parameters.variant} · ${parameters.bpm} BPM · ${positionLabel(item.position)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild className="h-11">
                      <Link to="/akkordfolgen/spielen" search={repertoirePlaySearch(item)}>
                        Öffnen
                      </Link>
                    </Button>
                    <Button
                      variant="secondary"
                      className="h-11"
                      onClick={() => {
                        setRenameItem(item);
                        setRenameValue(item.title);
                      }}
                    >
                      Umbenennen
                    </Button>
                    <Button variant="secondary" className="h-11" onClick={() => setEditItem(item)}>
                      Tonart und Lage
                    </Button>
                    <Button variant="ghost" className="h-11" onClick={() => setDeleteItem(item)}>
                      Löschen
                    </Button>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Dialog open={renameItem !== null} onOpenChange={(open) => !open && setRenameItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eintrag umbenennen</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (renameItem && renameValue.trim())
                rename.mutate({ id: renameItem.id, title: renameValue.trim() });
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="rename">Name</Label>
              <Input
                id="rename"
                className="h-11"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                maxLength={120}
                required
              />
            </div>
            <DialogFooter>
              <Button type="submit" className="h-11" disabled={rename.isPending}>
                Speichern
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={editItem !== null} onOpenChange={(open) => !open && setEditItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tonart und Lage</DialogTitle>
          </DialogHeader>
          {editItem && (
            <TransposeForm
              item={editItem}
              naming={naming}
              maxFret={
                isGuitarType(editItem.guitar_type) && editItem.guitar_type !== profileGuitar
                  ? GUITAR_TYPES[editItem.guitar_type].defaultMaxFret
                  : maxFret
              }
              busy={update.isPending}
              onSave={(patch) => {
                update.mutate({ id: editItem.id, patch });
                setEditItem(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteItem !== null} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eintrag löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteItem
                ? `„${deleteItem.title}“ wird dauerhaft aus deinem Repertoire entfernt.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteItem) remove.mutate(deleteItem.id);
              }}
            >
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function TransposeForm({
  item,
  naming,
  maxFret,
  busy,
  onSave,
}: {
  item: RepertoireItem;
  naming: "german" | "international";
  maxFret: number;
  busy: boolean;
  onSave: (patch: { key: string; position: number }) => void;
}) {
  const content = parseRepertoireContent(item);
  const parsed = parseKeyId(item.key);
  const mode = content?.mode ?? parsed?.mode ?? "major";
  const [key, setKey] = useState(parsed ?? keyFromPc(0, mode));
  const [position, setPosition] = useState(item.position);
  const positions = availablePositions(maxFret);
  const selectedPosition = positions.includes(position) ? position : (positions[0] ?? 0);

  return (
    <div className="space-y-4">
      <KeyPicker value={key} mode={mode} naming={naming} onChange={setKey} />
      <Segmented
        label="Lage"
        value={selectedPosition}
        onChange={setPosition}
        options={positions.map((value) => ({
          value,
          label: value === 0 ? "Offen" : `${value}. Bund`,
        }))}
      />
      <p className="text-sm text-muted-foreground">Das gespeicherte Tempo bleibt gleich.</p>
      <Button
        className="h-11"
        disabled={busy}
        onClick={() =>
          onSave({ key: keyId(keyFromPc(notePc(key.tonic), mode)), position: selectedPosition })
        }
      >
        Übernehmen
      </Button>
    </div>
  );
}
