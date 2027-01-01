import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CompactSelect, Segmented } from "@/components/music/controls";
import {
  OWN_BEAT_OPTIONS,
  OWN_CHORD_GROUPS,
  OWN_SEQUENCE_MAX,
  OWN_SEQUENCE_MIN,
  beatLabel,
  chordFromSaved,
  chordSpecLabel,
  contentFromDraft,
  emptyOwnDraft,
  ownDraftError,
  qualitiesForGroup,
  sequenceKey,
  type OwnChordGroup,
  type OwnSequenceDraft,
} from "@/lib/own-progression";
import type { SavedComposition } from "@/lib/saved-compositions";
import { lageOptionLabel } from "@/lib/neck-view";
import {
  DEFAULT_OWN_BEATS,
  DEFAULT_OWN_POSITION,
  type ChordSpec,
  type OwnChordBeats,
} from "@/music/core/progression";
import {
  CHORD_QUALITIES,
  type ChordQuality,
  type Mode,
  type Naming,
  formatNote,
  interval,
  intervalFromSemitones,
  keyFromPc,
} from "@/music/core/theory";
import { availablePositions } from "@/music/guitar/fretboard";

type PopupTab = "eigene" | OwnChordGroup;

export function OwnProgressionEditor({
  naming,
  maxFret,
  showSpecialModes,
  savedChords,
  initial,
  busy = false,
  onSave,
  onOpen,
}: {
  naming: Naming;
  maxFret: number;
  showSpecialModes: boolean;
  savedChords: SavedComposition[];
  initial?: OwnSequenceDraft;
  busy?: boolean;
  onSave: (draft: OwnSequenceDraft) => Promise<void> | void;
  onOpen?: (draft: OwnSequenceDraft) => void;
}) {
  const [draft, setDraft] = useState<OwnSequenceDraft>(initial ?? emptyOwnDraft());
  const [slotIndex, setSlotIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = sequenceKey(draft.tonicPc, draft.mode);

  const patch = (next: Partial<OwnSequenceDraft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setError(null);
  };

  const setSlot = (index: number, chord: ChordSpec | null) => {
    setDraft((current) => ({
      ...current,
      slots: current.slots.map((slot, currentIndex) =>
        currentIndex === index ? { chord } : slot,
      ),
    }));
    setError(null);
  };

  const save = async () => {
    const message = ownDraftError(draft);
    if (message) {
      setError(message);
      return;
    }
    await onSave(draft);
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="own-title">Text</Label>
          <Input
            id="own-title"
            aria-label="Text"
            className="h-11"
            value={draft.title}
            onChange={(event) => patch({ title: event.target.value })}
          />
        </div>
        <CompactSelect
          label="Grundton"
          value={draft.tonicPc}
          onChange={(tonicPc) => patch({ tonicPc })}
          options={Array.from({ length: 12 }, (_, value) => ({
            value,
            label: formatNote(keyFromPc(value, draft.mode).tonic, naming),
          }))}
        />
        <div className="space-y-1.5">
          <p className="text-[11px] text-muted-foreground">Modus</p>
          <Segmented
            label="Modus"
            value={draft.mode}
            onChange={(mode: Mode) => patch({ mode })}
            options={[
              { value: "major", label: "Dur" },
              { value: "minor", label: "Moll" },
            ]}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Die Tonart folgt der Übung. Beim Transponieren wandern die Akkorde mit.
      </p>
      <ol className="grid gap-2 sm:grid-cols-2">
        {draft.slots.map((slot, index) => (
          <li key={index}>
            <button
              type="button"
              className="flex min-h-16 w-full flex-col items-start rounded-lg border border-border bg-background px-3 py-2 text-left hover:border-primary/60"
              onClick={() => setSlotIndex(index)}
            >
              <span className="text-xs text-muted-foreground">Platzhalter {index + 1}</span>
              {slot.chord ? (
                <>
                  <span className="font-display text-lg font-semibold">
                    {chordSpecLabel(slot.chord, key, naming)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {beatLabel(slot.chord.beats)} ·{" "}
                    {lageOptionLabel(slot.chord.position ?? 0, maxFret, true)}
                    {slot.chord.frets ? " · gespeicherter Griff" : ""}
                  </span>
                </>
              ) : (
                <span className="text-sm text-muted-foreground">Akkord wählen</span>
              )}
            </button>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          className="h-11"
          disabled={draft.slots.length >= OWN_SEQUENCE_MAX}
          onClick={() =>
            setDraft((current) =>
              current.slots.length >= OWN_SEQUENCE_MAX
                ? current
                : { ...current, slots: [...current.slots, { chord: null }] },
            )
          }
        >
          Weiterer Platzhalter
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-11"
          disabled={draft.slots.length <= OWN_SEQUENCE_MIN}
          onClick={() =>
            setDraft((current) =>
              current.slots.length <= OWN_SEQUENCE_MIN
                ? current
                : { ...current, slots: current.slots.slice(0, -1) },
            )
          }
        >
          Letzten Platzhalter entfernen
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="h-11" disabled={busy} onClick={() => void save()}>
          Speichern
        </Button>
        {onOpen && (
          <Button
            type="button"
            variant="secondary"
            className="h-11"
            onClick={() => {
              const content = contentFromDraft(draft);
              if (!content) {
                setError(ownDraftError(draft));
                return;
              }
              onOpen(draft);
            }}
          >
            Übungen öffnen
          </Button>
        )}
      </div>
      <ChordSlotDialog
        open={slotIndex !== null}
        naming={naming}
        maxFret={maxFret}
        showSpecialModes={showSpecialModes}
        savedChords={savedChords}
        sequenceKeyPc={draft.tonicPc}
        mode={draft.mode}
        initial={slotIndex !== null ? (draft.slots[slotIndex]?.chord ?? null) : null}
        onOpenChange={(open) => {
          if (!open) setSlotIndex(null);
        }}
        onApply={(chord) => {
          if (slotIndex === null) return;
          setSlot(slotIndex, chord);
          setSlotIndex(null);
        }}
      />
    </div>
  );
}

function ChordSlotDialog({
  open,
  naming,
  maxFret,
  showSpecialModes,
  savedChords,
  sequenceKeyPc,
  mode,
  initial,
  onOpenChange,
  onApply,
}: {
  open: boolean;
  naming: Naming;
  maxFret: number;
  showSpecialModes: boolean;
  savedChords: SavedComposition[];
  sequenceKeyPc: number;
  mode: Mode;
  initial: ChordSpec | null;
  onOpenChange: (open: boolean) => void;
  onApply: (chord: ChordSpec) => void;
}) {
  const key = sequenceKey(sequenceKeyPc, mode);
  const [tab, setTab] = useState<PopupTab>("dur");
  const [rootPc, setRootPc] = useState(sequenceKeyPc);
  const [quality, setQuality] = useState<ChordQuality>("maj");
  const [beats, setBeats] = useState<OwnChordBeats>(DEFAULT_OWN_BEATS);
  const [position, setPosition] = useState(DEFAULT_OWN_POSITION);
  const [savedId, setSavedId] = useState<string | null>(null);
  const positions = availablePositions(maxFret);
  const library = savedChords.filter((item) => item.kind === "akkord" && item.chord);

  const resetFrom = (chord: ChordSpec | null) => {
    setTab(chord?.frets ? "eigene" : "dur");
    if (chord) {
      setRootPc((sequenceKeyPc + interval(chord.root).semitones) % 12);
      setQuality(chord.quality);
      setBeats(chord.beats ?? DEFAULT_OWN_BEATS);
      setPosition(chord.position ?? DEFAULT_OWN_POSITION);
      setSavedId(null);
    } else {
      setRootPc(sequenceKeyPc);
      setQuality("maj");
      setBeats(DEFAULT_OWN_BEATS);
      setPosition(DEFAULT_OWN_POSITION);
      setSavedId(null);
    }
  };

  const qualities = useMemo(
    () => (tab === "eigene" ? [] : qualitiesForGroup(tab, showSpecialModes)),
    [showSpecialModes, tab],
  );

  useEffect(() => {
    if (open) resetFrom(initial);
    // Reset only when the dialog opens for a slot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Akkord wählen</DialogTitle>
          <DialogDescription>
            Eigene Griffe bleiben exakt. Dauer und Lage gelten nur für diesen Platzhalter.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant={tab === "eigene" ? "default" : "secondary"}
            className="h-9"
            onClick={() => setTab("eigene")}
          >
            Eigene
          </Button>
          {OWN_CHORD_GROUPS.map((group) => (
            <Button
              key={group.id}
              type="button"
              variant={tab === group.id ? "default" : "secondary"}
              className="h-9"
              onClick={() => {
                setTab(group.id);
                const first = qualitiesForGroup(group.id, showSpecialModes)[0];
                if (first) setQuality(first);
                setSavedId(null);
              }}
            >
              {group.label}
            </Button>
          ))}
        </div>
        {tab === "eigene" ? (
          library.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Noch keine eigenen Akkorde. Speichere zuerst einen Griff unter Komposition.
            </p>
          ) : (
            <ul className="space-y-2">
              {library.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`w-full rounded-lg border px-3 py-2 text-left ${
                      savedId === item.id ? "border-primary bg-accent/40" : "border-border"
                    }`}
                    onClick={() => {
                      if (!item.chord) return;
                      const chord = chordFromSaved(item.chord, key);
                      setSavedId(item.id);
                      setRootPc((sequenceKeyPc + interval(chord.root).semitones) % 12);
                      setQuality(chord.quality);
                      setPosition(chord.position ?? DEFAULT_OWN_POSITION);
                    }}
                  >
                    {item.title}
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="space-y-3">
            <CompactSelect
              label="Grundton"
              value={rootPc}
              onChange={(next) => {
                setRootPc(next);
                setSavedId(null);
              }}
              options={Array.from({ length: 12 }, (_, value) => ({
                value,
                label: formatNote(keyFromPc(value, mode).tonic, naming),
              }))}
            />
            <div className="flex flex-wrap gap-1.5">
              {qualities.map((id) => (
                <Button
                  key={id}
                  type="button"
                  variant={quality === id ? "default" : "secondary"}
                  className="h-9"
                  aria-label={`Akkordtyp ${CHORD_QUALITIES[id].label}`}
                  onClick={() => {
                    setQuality(id);
                    setSavedId(null);
                  }}
                >
                  {CHORD_QUALITIES[id].label}
                </Button>
              ))}
            </div>
          </div>
        )}
        <CompactSelect
          label="Dauer"
          value={beats}
          onChange={(next) => setBeats(next)}
          options={OWN_BEAT_OPTIONS}
        />
        <CompactSelect
          label="Lage"
          value={position}
          onChange={(next) => setPosition(next)}
          options={positions.map((value) => ({
            value,
            label: lageOptionLabel(value, maxFret),
          }))}
        />
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (tab === "eigene") {
                const item = library.find((entry) => entry.id === savedId);
                if (!item?.chord) return;
                onApply({
                  ...chordFromSaved(item.chord, key),
                  beats,
                  position,
                });
                return;
              }
              onApply({
                root: intervalFromSemitones(rootPc - sequenceKeyPc),
                quality,
                beats,
                position,
              });
            }}
          >
            Übernehmen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
