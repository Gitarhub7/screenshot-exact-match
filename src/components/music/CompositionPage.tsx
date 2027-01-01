import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/AppHeader";
import { ChordBuilder, MelodyBuilder } from "@/components/music/PhraseBuilder";
import { CompactSelect, PageHeader, Panel, Segmented } from "@/components/music/controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGuitar } from "@/hooks/use-guitar";
import { emptyChordContent, emptyLickContent } from "@/music/core/builder";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";
import { authUserQuery } from "@/lib/data";
import { bundledTemplates } from "@/lib/bundled-templates";
import { progressionChordLine } from "@/lib/progressions";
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
  type LinkedProgression,
  type SavedComposition,
} from "@/lib/saved-compositions";
import { progressionTemplates } from "@/lib/templates";
import { encodeProgression } from "@/lib/workspace-params";
import type { ChordContent, LickContent } from "@/music/core/content";
import { progressionFromSymbols } from "@/music/core/progression";
import { keyId, parseKeyId } from "@/music/core/theory";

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
  const [newProgressionTitle, setNewProgressionTitle] = useState("");
  const [newProgressionChords, setNewProgressionChords] = useState("Am F C G");
  const [progressionError, setProgressionError] = useState<string | null>(null);
  const catalog = useMemo(() => progressionTemplates(bundledTemplates()), []);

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
        if (item.progression) akkord.progression = item.progression;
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
            ...(drafts.akkord.progression ? { progression: drafts.akkord.progression } : {}),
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
        if (item.progression) akkord.progression = item.progression;
        return { ...current, akkord };
      }
      if (!item.lick) return current;
      return { ...current, [item.kind]: { title: item.title, content: item.lick } };
    });
  };

  const progressionOptions = [
    { value: "", label: "Keine Folge" },
    ...savedProgressions.map((entry) => ({
      value: `saved:${entry.id}`,
      label: `${entry.title} · eigene Folge`,
    })),
    ...catalog.map((entry) => ({
      value: `template:${entry.template.id}`,
      label: entry.template.title,
    })),
  ];

  const applyProgressionChoice = (value: string) => {
    if (!value) {
      setDrafts((current) => {
        const akkord = { ...current.akkord };
        delete akkord.progression;
        return { ...current, akkord };
      });
      return;
    }
    const [source, id] = value.split(":");
    if (source === "saved") {
      const entry = savedProgressions.find((item) => item.id === id);
      if (!entry) return;
      const progression: LinkedProgression = {
        title: entry.title,
        keyId: entry.keyId,
        content: entry.content,
        savedId: entry.id,
      };
      setDrafts((current) => ({ ...current, akkord: { ...current.akkord, progression } }));
      return;
    }
    const entry = catalog.find((item) => item.template.id === id);
    if (!entry) return;
    const parsed = parseKeyId(entry.content.mode === "major" ? "C" : "Am");
    const progression: LinkedProgression = {
      title: entry.template.title,
      keyId: parsed ? keyId(parsed) : "Am",
      content: entry.content,
    };
    setDrafts((current) => ({ ...current, akkord: { ...current.akkord, progression } }));
  };

  const createProgression = async () => {
    const result = progressionFromSymbols(newProgressionChords, naming);
    if (!result.ok) {
      setProgressionError(result.error);
      return;
    }
    const titleText = newProgressionTitle.trim() || progressionChordLine(result.value.content, result.value.key, naming);
    try {
      const saved = await persistProgression(user?.id, {
        title: titleText,
        content: result.value.content,
        keyId: keyId(result.value.key),
      });
      setSavedProgressions(await loadSavedProgressions(user?.id));
      const progression: LinkedProgression = {
        title: saved.title,
        keyId: saved.keyId,
        content: saved.content,
        savedId: saved.id,
      };
      setDrafts((current) => ({ ...current, akkord: { ...current.akkord, progression } }));
      setProgressionError(null);
    } catch (cause) {
      setProgressionError(cause instanceof Error ? cause.message : "Die Akkordfolge konnte nicht angelegt werden.");
    }
  };

  const linked = drafts.akkord.progression;
  const progressionChoice = !linked
    ? ""
    : linked.savedId
      ? `saved:${linked.savedId}`
      : `template:${catalog.find((entry) => entry.template.title === linked.title)?.template.id ?? ""}`;
  const practiceHref = linked
    ? `/?c=${encodeURIComponent(encodeProgression(linked.content))}&k=${encodeURIComponent(linked.keyId)}`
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
                <p className="text-sm font-semibold">Akkordfolge</p>
                <CompactSelect
                  label="Akkordfolge verwenden"
                  value={progressionChoice}
                  onChange={applyProgressionChoice}
                  options={progressionOptions}
                />
                {linked && (
                  <p className="text-sm">
                    Verknüpft: {linked.title} ·{" "}
                    {progressionChordLine(
                      linked.content,
                      parseKeyId(linked.keyId) ?? { tonic: { letter: 5, acc: 0 }, mode: linked.content.mode },
                      naming,
                    )}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="secondary" className="h-11">
                    <a href={practiceHref}>Akkordfolge öffnen</a>
                  </Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <label className="text-sm">
                    Name der neuen Folge
                    <Input
                      aria-label="Name der neuen Folge"
                      className="mt-1 h-11"
                      value={newProgressionTitle}
                      onChange={(event) => setNewProgressionTitle(event.target.value)}
                    />
                  </label>
                  <label className="text-sm">
                    Akkorde
                    <Input
                      aria-label="Akkorde der neuen Folge"
                      className="mt-1 h-11"
                      value={newProgressionChords}
                      onChange={(event) => setNewProgressionChords(event.target.value)}
                    />
                  </label>
                  <Button className="h-11 self-end" variant="secondary" onClick={() => void createProgression()}>
                    Akkordfolge anlegen
                  </Button>
                </div>
                {progressionError && <p className="text-sm text-destructive">{progressionError}</p>}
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
                    <p className="text-xs text-muted-foreground">
                      {kindLabel(item.kind)}
                      {item.progression ? ` · ${item.progression.title}` : ""}
                    </p>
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
