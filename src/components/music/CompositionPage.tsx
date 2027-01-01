import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/AppHeader";
import { OwnProgressionEditor } from "@/components/music/OwnProgressionEditor";
import { ChordBuilder, MelodyBuilder } from "@/components/music/PhraseBuilder";
import { PageHeader, Panel, Segmented } from "@/components/music/controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGuitar } from "@/hooks/use-guitar";
import { emptyChordContent, emptyLickContent } from "@/music/core/builder";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";
import { authUserQuery } from "@/lib/data";
import {
  contentFromDraft,
  draftFromContent,
  emptyOwnDraft,
  ownPracticeHref,
  sequenceKey,
  type OwnSequenceDraft,
} from "@/lib/own-progression";
import { progressionChordLine } from "@/lib/progressions";
import {
  compositionOwnerId,
  defaultCompositionTitle,
  deleteComposition,
  loadSavedCompositions,
  readCompositionDrafts,
  saveComposition,
  writeCompositionDrafts,
  type CompositionDrafts,
  type CompositionKind,
  type SavedComposition,
} from "@/lib/saved-compositions";
import {
  loadSavedProgressions,
  persistDeleteProgression,
  persistProgression,
  persistUpdateProgression,
  type SavedProgression,
} from "@/lib/saved-progressions";
import type { ChordContent, LickContent } from "@/music/core/content";
import { keyId } from "@/music/core/theory";

export interface CompositionSearch {
  art?: CompositionKind;
  id?: string;
}

function emptyDrafts(): CompositionDrafts {
  const folge = emptyOwnDraft();
  return {
    lick: { title: defaultCompositionTitle("lick"), content: emptyLickContent("lick") },
    solo: { title: defaultCompositionTitle("solo"), content: emptyLickContent("solo") },
    akkord: { title: defaultCompositionTitle("akkord"), content: emptyChordContent() },
    folge: { title: folge.title, draft: folge },
  };
}

function kindLabel(kind: CompositionKind): string {
  if (kind === "solo") return "Solo";
  if (kind === "akkord") return "Akkord";
  if (kind === "folge") return "Akkordfolge";
  return "Lick";
}

export function CompositionPage({ search }: { search?: CompositionSearch }) {
  const { naming, maxFret, guitarType, showSpecialModes } = useGuitar();
  const page = usePageContent("komposition");
  const { data: user, isPending: authPending } = useQuery(authUserQuery);
  const ownerId = compositionOwnerId(user?.id);
  const [kind, setKind] = useState<CompositionKind>(search?.art ?? "lick");
  const [drafts, setDrafts] = useState<CompositionDrafts>(emptyDrafts);
  const [library, setLibrary] = useState<SavedComposition[]>([]);
  const [sequences, setSequences] = useState<SavedProgression[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>(search?.id);
  const [draftState, setDraftState] = useState("Entwurf bereit");
  const [busy, setBusy] = useState(false);
  const [sequenceEpoch, setSequenceEpoch] = useState(0);
  const holdDraftState = useRef(false);

  useEffect(() => {
    if (authPending) return;
    const fallback = emptyDrafts();
    setDrafts(readCompositionDrafts(ownerId, fallback));
    setSequenceEpoch((value) => value + 1);
    setLibrary(loadSavedCompositions(user?.id));
    void loadSavedProgressions(user?.id).then(setSequences);
  }, [authPending, ownerId, user?.id]);

  useEffect(() => {
    if (authPending) return;
    if (search?.art) setKind(search.art);
    if (!search?.id) return;
    if (search.art === "folge") {
      void loadSavedProgressions(user?.id).then((items) => {
        const item = items.find((entry) => entry.id === search.id);
        if (!item) return;
        setActiveId(item.id);
        setKind("folge");
        setSequences(items);
        setDrafts((current) => ({
          ...current,
          folge: {
            title: item.title,
            draft: draftFromContent(item.content, item.keyId, item.title),
          },
        }));
        setSequenceEpoch((value) => value + 1);
      });
      return;
    }
    const item = loadSavedCompositions(user?.id).find((entry) => entry.id === search.id);
    if (!item) return;
    setActiveId(item.id);
    setKind(item.kind);
    setDrafts((current) => {
      if (item.kind === "akkord" && item.chord) {
        return { ...current, akkord: { title: item.title, content: item.chord } };
      }
      if (item.lick) {
        return { ...current, [item.kind]: { title: item.title, content: item.lick } };
      }
      return current;
    });
  }, [authPending, search?.art, search?.id, user?.id]);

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
    kind === "akkord"
      ? drafts.akkord.title
      : kind === "solo"
        ? drafts.solo.title
        : kind === "folge"
          ? drafts.folge.title
          : drafts.lick.title;

  const setTitle = (next: string) => {
    setDrafts((current) => {
      if (kind === "akkord") return { ...current, akkord: { ...current.akkord, title: next } };
      if (kind === "solo") return { ...current, solo: { ...current.solo, title: next } };
      if (kind === "folge") {
        return {
          ...current,
          folge: { title: next, draft: { ...current.folge.draft, title: next } },
        };
      }
      return { ...current, lick: { ...current.lick, title: next } };
    });
  };

  const saveSequence = async (draft: OwnSequenceDraft) => {
    const content = contentFromDraft(draft);
    if (!content) {
      setDraftState("Wähle mindestens zwei Akkorde und fülle jeden Platzhalter.");
      return;
    }
    const key = sequenceKey(draft.tonicPc, draft.mode);
    const sequenceTitle = draft.title.trim() || progressionChordLine(content, key, naming);
    setBusy(true);
    try {
      const stored = activeId
        ? await persistUpdateProgression(user?.id, activeId, {
            title: sequenceTitle,
            content,
            keyId: keyId(key),
          })
        : await persistProgression(user?.id, {
            title: sequenceTitle,
            content,
            keyId: keyId(key),
          });
      setActiveId(stored.id);
      setSequenceDraft({ ...draft, title: sequenceTitle });
      setSequences(await loadSavedProgressions(user?.id));
      holdDraftState.current = true;
      setDraftState("In der Bibliothek gespeichert");
    } catch (cause) {
      setDraftState(cause instanceof Error ? cause.message : "Speichern fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  };

  const saveCurrent = async () => {
    if (kind === "folge") {
      await saveSequence(drafts.folge.draft);
      return;
    }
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
    holdDraftState.current = true;
    setDraftState("In der Bibliothek gespeichert");
  };

  const openItem = (item: SavedComposition) => {
    setActiveId(item.id);
    setKind(item.kind);
    holdDraftState.current = true;
    setDrafts((current) => {
      if (item.kind === "akkord" && item.chord) {
        return { ...current, akkord: { title: item.title, content: item.chord } };
      }
      if (!item.lick) return current;
      return { ...current, [item.kind]: { title: item.title, content: item.lick } };
    });
    setDraftState("Gespeicherten Tab geöffnet");
  };

  const openSequence = (item: SavedProgression) => {
    setActiveId(item.id);
    setKind("folge");
    holdDraftState.current = true;
    setDrafts((current) => ({
      ...current,
      folge: {
        title: item.title,
        draft: draftFromContent(item.content, item.keyId, item.title),
      },
    }));
    setSequenceEpoch((value) => value + 1);
    setDraftState("Gespeicherte Akkordfolge geöffnet");
  };

  const setSequenceDraft = (draft: OwnSequenceDraft) => {
    setDrafts((current) => ({
      ...current,
      folge: { title: draft.title, draft },
    }));
  };

  return (
    <div className="min-h-screen overflow-x-hidden pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-24">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] min-w-0 space-y-3 px-4 py-3 sm:px-8 sm:py-5">
        <PageHeader
          title={fieldText(page, "title", "Komposition")}
          lead={fieldText(
            page,
            "lead",
            "Baue eigene Licks, Solos, Akkordgriffe und Akkordfolgen. Tippe Töne, höre die Idee und exportiere den Tab.",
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
            { value: "folge", label: "Akkordfolge" },
          ]}
        />
        <Panel
          title={
            kind === "akkord"
              ? "Eigener Akkord"
              : kind === "solo"
                ? "Eigenes Solo"
                : kind === "folge"
                  ? "Eigene Akkordfolge"
                  : "Eigenes Lick"
          }
        >
          {kind !== "folge" && (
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
              <Button className="h-11" disabled={busy} onClick={() => void saveCurrent()}>
                Speichern
              </Button>
              <p className="text-xs text-muted-foreground" role="status">
                {draftState}
              </p>
            </div>
          )}
          {kind === "folge" && (
            <p className="mb-3 text-xs text-muted-foreground" role="status">
              {draftState}
            </p>
          )}
          {kind === "folge" ? (
            <OwnProgressionEditor
              key={`folge-${sequenceEpoch}-${activeId ?? "draft"}`}
              naming={naming}
              maxFret={maxFret}
              guitarType={guitarType}
              showSpecialModes={showSpecialModes}
              savedChords={library}
              initial={drafts.folge.draft}
              busy={busy}
              onSave={async (draft) => {
                setSequenceDraft(draft);
                await saveSequence(draft);
              }}
              onOpen={(draft) => {
                const content = contentFromDraft(draft);
                if (!content) return;
                const key = sequenceKey(draft.tonicPc, draft.mode);
                window.location.assign(ownPracticeHref(content, key, draft.meter));
              }}
            />
          ) : kind === "akkord" ? (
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
        <Panel
          title="Eigene Bibliothek"
          hint="Gespeicherte Licks, Solos, Akkorde und Akkordfolgen öffnest du hier wieder."
        >
          {library.length === 0 && sequences.length === 0 ? (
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
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10"
                      onClick={() => openItem(item)}
                    >
                      Öffnen
                    </Button>
                    <Button
                      type="button"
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
              {sequences.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                >
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">Akkordfolge</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10"
                      onClick={() => openSequence(item)}
                    >
                      Öffnen
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-10"
                      onClick={() => {
                        void persistDeleteProgression(user?.id, item.id).then(async () => {
                          setSequences(await loadSavedProgressions(user?.id));
                          if (activeId === item.id) setActiveId(undefined);
                        });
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
