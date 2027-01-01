import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/AppHeader";
import { ChordBuilder, MelodyBuilder } from "@/components/music/PhraseBuilder";
import { CompactSelect, PageHeader, Panel, Segmented } from "@/components/music/controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGuitar } from "@/hooks/use-guitar";
import { emptyChordContent, emptyLickContent, originalKeyOf } from "@/music/core/builder";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";
import { authUserQuery } from "@/lib/data";
import { progressionChordLine } from "@/lib/progressions";
import {
  addSequenceChord,
  basisChords,
  chordSpecFromContent,
  chordSpecLabel,
  OWN_SEQUENCE_MAX,
  OWN_SEQUENCE_MIN,
  removeLastSequenceChord,
  replaceSequenceChord,
  sequenceKey,
  sequencePracticeHref,
} from "@/lib/own-progression";
import {
  loadSavedProgressions,
  persistProgression,
  type SavedProgression,
} from "@/lib/saved-progressions";
import {
  compositionOwnerId,
  defaultCompositionTitle,
  deleteComposition,
  loadSavedCompositions,
  readCompositionDrafts,
  saveComposition,
  writeCompositionDrafts,
  type ChordDraft,
  type CompositionDrafts,
  type CompositionKind,
  type OwnSequenceDraft,
  type SavedComposition,
} from "@/lib/saved-compositions";
import type { ChordContent, LickContent } from "@/music/core/content";
import { clampBpm, type ChordSpec } from "@/music/core/progression";
import { formatKey, keyId, parseKeyId } from "@/music/core/theory";

export interface CompositionSearch {
  art?: CompositionKind;
  id?: string;
}

function emptyDrafts(): CompositionDrafts {
  return {
    lick: { title: defaultCompositionTitle("lick"), content: emptyLickContent("lick") },
    solo: { title: defaultCompositionTitle("solo"), content: emptyLickContent("solo") },
    akkord: { title: defaultCompositionTitle("akkord"), content: emptyChordContent() },
  };
}

function kindLabel(kind: CompositionKind): string {
  if (kind === "solo") return "Solo";
  if (kind === "akkord") return "Akkord";
  return "Lick";
}

function newSequence(content: ChordContent): OwnSequenceDraft {
  const stored = originalKeyOf(content);
  const key = sequenceKey(keyId(stored), stored.mode);
  return {
    title: "Eigene Akkordfolge",
    keyId: keyId(key),
    content: { mode: key.mode, chords: [chordSpecFromContent(content, key)] },
    barsPerChord: 1,
    bpm: 90,
  };
}

export function CompositionPage({ search }: { search?: CompositionSearch }) {
  const { naming, maxFret, guitarType, showSpecialModes } = useGuitar();
  const page = usePageContent("komposition");
  const { data: user } = useQuery(authUserQuery);
  const ownerId = compositionOwnerId(user?.id);
  const [kind, setKind] = useState<CompositionKind>(search?.art ?? "lick");
  const [drafts, setDrafts] = useState<CompositionDrafts>(emptyDrafts);
  const [library, setLibrary] = useState<SavedComposition[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>(search?.id);
  const [draftState, setDraftState] = useState("Entwurf bereit");
  const [savedProgressions, setSavedProgressions] = useState<SavedProgression[]>([]);
  const [selectedChord, setSelectedChord] = useState(0);
  const [basisChoice, setBasisChoice] = useState("current");
  const [sequenceError, setSequenceError] = useState<string | null>(null);
  const holdDraftState = useRef(false);

  useEffect(() => {
    const fallback = emptyDrafts();
    setDrafts(readCompositionDrafts(ownerId, fallback));
    setLibrary(loadSavedCompositions(user?.id));
    void loadSavedProgressions(user?.id).then(setSavedProgressions);
  }, [ownerId, user?.id]);

  useEffect(() => {
    if (search?.art) setKind(search.art);
    if (!search?.id) return;
    const item = loadSavedCompositions(user?.id).find((entry) => entry.id === search.id);
    if (!item) return;
    setActiveId(item.id);
    setKind(item.kind);
    setDrafts((current) => {
      if (item.kind === "akkord" && item.chord) {
        const akkord: ChordDraft = { title: item.title, content: item.chord };
        if (current.akkord.sequence) akkord.sequence = current.akkord.sequence;
        return { ...current, akkord };
      }
      if (item.lick) {
        return { ...current, [item.kind]: { title: item.title, content: item.lick } };
      }
      return current;
    });
  }, [search?.art, search?.id, user?.id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      writeCompositionDrafts(ownerId, drafts);
      if (holdDraftState.current) {
        holdDraftState.current = false;
        return;
      }
      setDraftState("Entwurf automatisch gespeichert");
    }, 250);
    return () => window.clearTimeout(timer);
  }, [drafts, ownerId]);

  const title =
    kind === "akkord" ? drafts.akkord.title : kind === "solo" ? drafts.solo.title : drafts.lick.title;

  const setTitle = (next: string) => {
    setDrafts((current) => {
      if (kind === "akkord") return { ...current, akkord: { ...current.akkord, title: next } };
      if (kind === "solo") return { ...current, solo: { ...current.solo, title: next } };
      return { ...current, lick: { ...current.lick, title: next } };
    });
  };

  const saveCurrent = () => {
    const payload =
      kind === "akkord"
        ? {
            ...(activeId ? { id: activeId } : {}),
            kind,
            title: drafts.akkord.title,
            chord: drafts.akkord.content,
          }
        : {
            ...(activeId ? { id: activeId } : {}),
            kind,
            title: kind === "solo" ? drafts.solo.title : drafts.lick.title,
            lick: kind === "solo" ? drafts.solo.content : drafts.lick.content,
          };
    const saved = saveComposition(ownerId, payload);
    setActiveId(saved.id);
    setLibrary(loadSavedCompositions(user?.id));
    setDraftState("In der Bibliothek gespeichert");
  };

  const openItem = (item: SavedComposition) => {
    setActiveId(item.id);
    setKind(item.kind);
    setDrafts((current) => {
      if (item.kind === "akkord" && item.chord) {
        const akkord: ChordDraft = { title: item.title, content: item.chord };
        if (current.akkord.sequence) akkord.sequence = current.akkord.sequence;
        return { ...current, akkord };
      }
      if (!item.lick) return current;
      return { ...current, [item.kind]: { title: item.title, content: item.lick } };
    });
  };

  const sequence = drafts.akkord.sequence;
  const sequenceKeyValue = sequence
    ? sequenceKey(sequence.keyId, sequence.content.mode)
    : sequenceKey(keyId(originalKeyOf(drafts.akkord.content)), drafts.akkord.content.mode);
  const libraryChords = library.filter((item) => item.kind === "akkord" && item.chord);

  const basisOptions = useMemo(() => {
    const options = [
      {
        value: "current",
        label: `Aktueller Akkord · ${chordSpecLabel(
          chordSpecFromContent(drafts.akkord.content, sequenceKeyValue),
          sequenceKeyValue,
          naming,
        )}`,
      },
      ...libraryChords.map((item) => ({
        value: `lib:${item.id}`,
        label: `${item.title} · ${chordSpecLabel(
          chordSpecFromContent(item.chord!, sequenceKeyValue),
          sequenceKeyValue,
          naming,
        )}`,
      })),
      ...basisChords(sequenceKeyValue.mode).map((spec, index) => ({
        value: `basis:${index}`,
        label: chordSpecLabel(spec, sequenceKeyValue, naming),
      })),
    ];
    return options;
  }, [drafts.akkord.content, libraryChords, naming, sequenceKeyValue]);

  const chosenSpec = (): ChordSpec | null => {
    if (basisChoice === "current") {
      return chordSpecFromContent(drafts.akkord.content, sequenceKeyValue);
    }
    if (basisChoice.startsWith("lib:")) {
      const item = libraryChords.find((entry) => entry.id === basisChoice.slice(4));
      return item?.chord ? chordSpecFromContent(item.chord, sequenceKeyValue) : null;
    }
    if (basisChoice.startsWith("basis:")) {
      return basisChords(sequenceKeyValue.mode)[Number(basisChoice.slice(6))] ?? null;
    }
    return null;
  };

  const patchSequence = (patch: Partial<OwnSequenceDraft>) => {
    setDrafts((current) => {
      const existing = current.akkord.sequence ?? newSequence(current.akkord.content);
      return { ...current, akkord: { ...current.akkord, sequence: { ...existing, ...patch } } };
    });
    setSequenceError(null);
  };

  const startSequence = () => {
    setDrafts((current) => ({
      ...current,
      akkord: { ...current.akkord, sequence: newSequence(current.akkord.content) },
    }));
    setSelectedChord(0);
    setBasisChoice("current");
    setSequenceError(null);
  };

  const applyReplace = () => {
    if (!sequence) return;
    const spec = chosenSpec();
    if (!spec) return;
    patchSequence({ content: replaceSequenceChord(sequence.content, selectedChord, spec) });
  };

  const applyAdd = () => {
    if (!sequence) return;
    const spec = chosenSpec();
    if (!spec) return;
    if (sequence.content.chords.length >= OWN_SEQUENCE_MAX) {
      setSequenceError("Maximal acht Akkorde pro Folge.");
      return;
    }
    patchSequence({ content: addSequenceChord(sequence.content, spec) });
    setSelectedChord(sequence.content.chords.length);
  };

  const saveSequence = async () => {
    if (!sequence) return;
    if (sequence.content.chords.length < OWN_SEQUENCE_MIN) {
      setSequenceError("Gib mindestens zwei Akkorde ein.");
      return;
    }
    const titleText =
      sequence.title.trim() ||
      progressionChordLine(sequence.content, sequenceKeyValue, naming);
    try {
      const saved = await persistProgression(user?.id, {
        title: titleText,
        content: sequence.content,
        keyId: sequence.keyId,
      });
      setSavedProgressions(await loadSavedProgressions(user?.id));
      holdDraftState.current = true;
      patchSequence({ title: saved.title, savedId: saved.id, keyId: saved.keyId });
      setDraftState("Akkordfolge gespeichert");
    } catch (cause) {
      setSequenceError(
        cause instanceof Error ? cause.message : "Die Akkordfolge konnte nicht gespeichert werden.",
      );
    }
  };

  const openSavedSequence = (entry: SavedProgression) => {
    const parsed = parseKeyId(entry.keyId);
    const mode = entry.content.mode;
    const key = parsed ? sequenceKey(entry.keyId, mode) : sequenceKey(mode === "major" ? "C" : "Am", mode);
    setDrafts((current) => ({
      ...current,
      akkord: {
        ...current.akkord,
        sequence: {
          title: entry.title,
          keyId: keyId(key),
          content: entry.content,
          barsPerChord: current.akkord.sequence?.barsPerChord ?? 1,
          bpm: current.akkord.sequence?.bpm ?? 90,
          savedId: entry.id,
        },
      },
    }));
    setSelectedChord(0);
    setSequenceError(null);
  };

  const practiceHref = sequence
    ? sequencePracticeHref({
        content: sequence.content,
        keyId: sequence.keyId,
        bpm: sequence.bpm,
        barsPerChord: sequence.barsPerChord,
      })
    : "/";

  return (
    <div className="min-h-screen overflow-x-hidden pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-24">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] min-w-0 space-y-3 px-4 py-3 sm:px-8 sm:py-5">
        <PageHeader
          title={fieldText(page, "title", "Komposition")}
          lead={fieldText(
            page,
            "lead",
            "Baue eigene Licks, Solos und Akkordgriffe. Tippe Töne, höre die Idee und exportiere den Tab.",
          )}
        />
        <Segmented
          variant="switch"
          label="Kompositionsart"
          className="flex w-full sm:inline-flex sm:w-auto [&>button]:flex-auto sm:[&>button]:flex-none"
          value={kind}
          onChange={(next) => {
            setKind(next);
            setActiveId(undefined);
          }}
          options={[
            { value: "lick", label: "Lick" },
            { value: "solo", label: "Solo" },
            { value: "akkord", label: "Akkord" },
          ]}
        />
        <Panel title={kind === "akkord" ? "Eigener Akkord" : kind === "solo" ? "Eigenes Solo" : "Eigenes Lick"}>
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <label className="min-w-48 flex-1 text-sm">
              Name
              <Input
                aria-label="Name"
                className="mt-1 h-11"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <Button className="h-11" onClick={saveCurrent}>
              Speichern
            </Button>
            <p className="text-xs text-muted-foreground" role="status">
              {draftState}
            </p>
          </div>
          {kind === "akkord" ? (
            <div className="space-y-4">
              <ChordBuilder
                content={drafts.akkord.content}
                naming={naming}
                maxFret={maxFret}
                allowExport
                showSpecialModes={showSpecialModes}
                onChange={(content: ChordContent) =>
                  setDrafts((current) => ({ ...current, akkord: { ...current.akkord, content } }))
                }
              />
              <div className="space-y-3 rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Individuelle Akkordfolge</p>
                  <Button className="h-11" variant="secondary" onClick={startSequence}>
                    Neu
                  </Button>
                </div>
                {!sequence ? (
                  <p className="text-sm text-muted-foreground">
                    Starte eine neue Folge aus dem eigenen Akkord. Die Tonart bleibt fest, Übungen
                    folgen dieser Tonart.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <label className="block text-sm">
                      Name der Folge
                      <Input
                        aria-label="Name der Folge"
                        className="mt-1 h-11"
                        value={sequence.title}
                        onChange={(event) => patchSequence({ title: event.target.value })}
                      />
                    </label>
                    <p className="text-sm">
                      Tonart fest: {formatKey(sequenceKeyValue, naming)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Übungen werden in diese Tonart transponiert.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <CompactSelect
                        label="Modus"
                        value={sequence.content.mode}
                        onChange={(mode) => {
                          const nextKey = sequenceKey(sequence.keyId, mode);
                          patchSequence({
                            keyId: keyId(nextKey),
                            content: { ...sequence.content, mode },
                          });
                        }}
                        options={[
                          { value: "major", label: "Dur" },
                          { value: "minor", label: "Moll" },
                        ]}
                      />
                      <CompactSelect
                        label="Takte"
                        value={sequence.barsPerChord}
                        onChange={(bars) => patchSequence({ barsPerChord: bars === 2 ? 2 : 1 })}
                        options={[
                          { value: 1, label: "1 Takt" },
                          { value: 2, label: "2 Takte" },
                        ]}
                      />
                      <label className="text-sm">
                        BPM
                        <Input
                          aria-label="BPM"
                          className="mt-1 h-11 w-24"
                          type="number"
                          min={40}
                          max={220}
                          value={sequence.bpm}
                          onChange={(event) =>
                            patchSequence({ bpm: clampBpm(Number(event.target.value) || 90) })
                          }
                        />
                      </label>
                    </div>
                    <ol className="flex flex-wrap gap-2">
                      {sequence.content.chords.map((chord, index) => (
                        <li key={`${chord.root}-${chord.quality}-${index}`}>
                          <Button
                            type="button"
                            variant={selectedChord === index ? "default" : "secondary"}
                            className="h-10"
                            aria-pressed={selectedChord === index}
                            onClick={() => setSelectedChord(index)}
                          >
                            {chordSpecLabel(chord, sequenceKeyValue, naming)}
                          </Button>
                        </li>
                      ))}
                    </ol>
                    <CompactSelect
                      label="Basis"
                      value={basisChoice}
                      onChange={setBasisChoice}
                      options={basisOptions}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button className="h-11" variant="secondary" onClick={applyReplace}>
                        Ersetzen
                      </Button>
                      <Button className="h-11" variant="secondary" onClick={applyAdd}>
                        Addieren
                      </Button>
                      <Button
                        className="h-11"
                        variant="ghost"
                        onClick={() =>
                          patchSequence({ content: removeLastSequenceChord(sequence.content) })
                        }
                      >
                        Letzten Akkord entfernen
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button className="h-11" onClick={() => void saveSequence()}>
                        Akkordfolge speichern
                      </Button>
                      <Button asChild variant="secondary" className="h-11">
                        <a href={practiceHref}>Übungen öffnen</a>
                      </Button>
                    </div>
                    {sequenceError && <p className="text-sm text-destructive">{sequenceError}</p>}
                  </div>
                )}
                {savedProgressions.length > 0 && (
                  <ul className="space-y-2">
                    {savedProgressions.slice(0, 6).map((entry) => (
                      <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm">
                          {entry.title}
                          <span className="ml-2 text-xs text-muted-foreground">
                            {progressionChordLine(
                              entry.content,
                              sequenceKey(entry.keyId, entry.content.mode),
                              naming,
                            )}
                          </span>
                        </span>
                        <Button
                          variant="secondary"
                          className="h-10"
                          onClick={() => openSavedSequence(entry)}
                        >
                          Öffnen
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <MelodyBuilder
              title={title}
              content={kind === "solo" ? drafts.solo.content : drafts.lick.content}
              naming={naming}
              maxFret={maxFret}
              guitarType={guitarType}
              allowExport
              onChange={(content: LickContent) =>
                setDrafts((current) =>
                  kind === "solo"
                    ? { ...current, solo: { ...current.solo, content } }
                    : { ...current, lick: { ...current.lick, content } },
                )
              }
            />
          )}
        </Panel>
        <Panel title="Eigene Bibliothek" hint="Gespeicherte Licks, Solos und Akkorde öffnest du hier wieder.">
          {library.length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch nichts gespeichert.</p>
          ) : (
            <ul className="space-y-2">
              {library.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                >
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{kindLabel(item.kind)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="h-10" onClick={() => openItem(item)}>
                      Öffnen
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-10"
                      onClick={() => {
                        deleteComposition(ownerId, item.id);
                        setLibrary(loadSavedCompositions(user?.id));
                        if (activeId === item.id) setActiveId(undefined);
                      }}
                    >
                      Löschen
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </main>
    </div>
  );
}
