import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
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
import { PracticePlayer, type PlayerSettings } from "@/components/music/PracticePlayer";
import { TabLegend, TabView } from "@/components/music/TabView";
import {
  OWN_BEAT_OPTIONS,
  OWN_CHORD_GROUPS,
  OWN_SEQUENCE_MAX,
  addOwnSlot,
  beatLabel,
  chordFromSaved,
  chordSpecLabel,
  contentFromDraft,
  defaultOwnChord,
  emptyOwnDraft,
  ownDraftBars,
  ownDraftError,
  qualitiesForGroup,
  removeOwnSlot,
  sequenceKey,
  type OwnChordGroup,
  type OwnSequenceDraft,
} from "@/lib/own-progression";
import type { SavedComposition } from "@/lib/saved-compositions";
import { lageOptionLabel } from "@/lib/neck-view";
import { uiBeatChanged } from "@/lib/tab-scroll";
import {
  DEFAULT_OWN_POSITION,
  METER_IDS,
  type ChordSpec,
  type Meter,
  type OwnChordBeats,
  defaultOwnBeatsForMeter,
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
import type { GuitarType } from "@/music/guitar/fretboard";
import { realizeProgression } from "@/music/guitar/realize";

type PopupTab = "eigene" | OwnChordGroup;

export function OwnProgressionEditor({
  naming,
  maxFret,
  showSpecialModes,
  savedChords,
  guitarType = "western",
  initial,
  busy = false,
  onSave,
  onOpen,
}: {
  naming: Naming;
  maxFret: number;
  showSpecialModes: boolean;
  savedChords: SavedComposition[];
  guitarType?: GuitarType;
  initial?: OwnSequenceDraft;
  busy?: boolean;
  onSave: (draft: OwnSequenceDraft) => Promise<void> | void;
  onOpen?: (draft: OwnSequenceDraft) => void;
}) {
  const [draft, setDraft] = useState<OwnSequenceDraft>(initial ?? emptyOwnDraft());
  const [slotIndex, setSlotIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [beat, setBeat] = useState<number | null>(null);
  const key = sequenceKey(draft.tonicPc, draft.mode);
  const content = contentFromDraft(draft);
  const bars = ownDraftBars(draft);
  const piece = useMemo(() => {
    if (!content) return null;
    try {
      return realizeProgression(content, key, {
        variant: "basis",
        meter: draft.meter,
        barsPerChord: 1,
        maxFret,
        position: 0,
      });
    } catch {
      return null;
    }
  }, [content, draft.meter, key, maxFret]);
  const player: PlayerSettings = {
    bpm: 80,
    meter: draft.meter,
    barsPerChord: 1,
    countInBars: 0,
    beat: true,
    chords: true,
  };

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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
        <CompactSelect
          label="Taktart"
          value={draft.meter}
          onChange={(meter: Meter) => patch({ meter })}
          options={METER_IDS.filter((id) => id === "4/4" || id === "6/8").map((id) => ({
            value: id,
            label: id,
          }))}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Die Tonart folgt der Übung. Beim Transponieren wandern die Akkorde mit. Die Taktzahl folgt
        der Dauer: {bars} {bars === 1 ? "Takt" : "Takte"} in {draft.meter}.
      </p>
      <ol className="grid gap-2 sm:grid-cols-2">
        {draft.slots.map((slot, index) => (
          <li key={index} className="flex items-stretch gap-2">
            <button
              type="button"
              aria-label={
                slot.chord
                  ? `Akkord ${index + 1}: ${chordSpecLabel(slot.chord, key, naming)}`
                  : `Platzhalter ${index + 1}`
              }
              className="flex min-h-16 min-w-0 flex-1 flex-col items-start rounded-lg border border-border bg-background px-3 py-2 text-left hover:border-primary/60"
              onClick={() => setSlotIndex(index)}
            >
              {slot.chord ? (
                <>
                  <span className="text-xs text-muted-foreground">Akkord {index + 1}</span>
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
                <span className="flex items-center gap-2 text-sm font-semibold text-success">
                  <Plus className="size-5" aria-hidden="true" />
                  Platzhalter {index + 1}
                </span>
              )}
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0 text-destructive hover:text-destructive"
              aria-label={`Akkord ${index + 1} löschen`}
              onClick={() => setDraft((current) => removeOwnSlot(current, index))}
            >
              <X className="size-5" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ol>
      <Button
        type="button"
        variant="secondary"
        className="h-11 text-success"
        disabled={draft.slots.length >= OWN_SEQUENCE_MAX}
        aria-label="Platzhalter hinzufügen"
        onClick={() => setDraft((current) => addOwnSlot(current))}
      >
        <Plus className="size-5" aria-hidden="true" />
        Platzhalter
      </Button>
      {piece && (
        <div className="space-y-2">
          <TabView piece={piece} naming={naming} beat={beat} />
          <TabLegend piece={piece} />
          <PracticePlayer
            mini={false}
            piece={piece}
            settings={player}
            guitarType={guitarType}
            onSettings={() => undefined}
            fixedForm
            onBeat={(next) => setBeat((prev) => (uiBeatChanged(prev, next) ? next : prev))}
            label="Akkordfolge abspielen"
          />
        </div>
      )}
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
              const next = contentFromDraft(draft);
              if (!next) {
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
        meter={draft.meter}
        initial={slotIndex !== null ? (draft.slots[slotIndex]?.chord ?? null) : null}
        fallback={defaultOwnChord(draft)}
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
  meter,
  initial,
  fallback,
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
  meter: Meter;
  initial: ChordSpec | null;
  fallback: ChordSpec;
  onOpenChange: (open: boolean) => void;
  onApply: (chord: ChordSpec) => void;
}) {
  const key = sequenceKey(sequenceKeyPc, mode);
  const defaultBeats = defaultOwnBeatsForMeter(meter);
  const [tab, setTab] = useState<PopupTab>("dur");
  const [rootPc, setRootPc] = useState(sequenceKeyPc);
  const [quality, setQuality] = useState<ChordQuality>(fallback.quality);
  const [beats, setBeats] = useState<OwnChordBeats>(defaultBeats);
  const [position, setPosition] = useState(DEFAULT_OWN_POSITION);
  const [savedId, setSavedId] = useState<string | null>(null);
  const positions = availablePositions(maxFret);
  const library = savedChords.filter((item) => item.kind === "akkord" && item.chord);

  const resetFrom = (chord: ChordSpec | null) => {
    setTab(chord?.frets ? "eigene" : "dur");
    if (chord) {
      setRootPc((sequenceKeyPc + interval(chord.root).semitones) % 12);
      setQuality(chord.quality);
      setBeats(chord.beats ?? defaultBeats);
      setPosition(chord.position ?? DEFAULT_OWN_POSITION);
      setSavedId(null);
    } else {
      setRootPc(sequenceKeyPc);
      setQuality(fallback.quality);
      setBeats(defaultBeats);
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
                    <span className="block font-medium">{item.title}</span>
                    {item.chord && (
                      <span className="block text-xs text-muted-foreground">
                        {chordSpecLabel(chordFromSaved(item.chord, key), key, naming)}
                      </span>
                    )}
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
