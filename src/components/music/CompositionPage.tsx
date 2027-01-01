import { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ChordBuilder, MelodyBuilder } from "@/components/music/PhraseBuilder";
import { PageHeader, Panel, Segmented } from "@/components/music/controls";
import { useGuitar } from "@/hooks/use-guitar";
import { emptyChordContent, emptyLickContent } from "@/music/core/builder";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";
import type { ChordContent, LickContent } from "@/music/core/content";

type CompositionKind = "lick" | "solo" | "akkord";

export function CompositionPage() {
  const { naming, maxFret, guitarType } = useGuitar();
  const page = usePageContent("komposition");
  const [kind, setKind] = useState<CompositionKind>("lick");
  const [lick, setLick] = useState<LickContent>(() => emptyLickContent("lick"));
  const [solo, setSolo] = useState<LickContent>(() => emptyLickContent("solo"));
  const [chord, setChord] = useState<ChordContent>(() => emptyChordContent());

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
          onChange={setKind}
          options={[
            { value: "lick", label: "Lick" },
            { value: "solo", label: "Solo" },
            { value: "akkord", label: "Akkord" },
          ]}
        />
        <Panel
          title={
            kind === "akkord" ? "Eigener Akkord" : kind === "solo" ? "Eigenes Solo" : "Eigenes Lick"
          }
        >
          {kind === "akkord" ? (
            <ChordBuilder
              content={chord}
              naming={naming}
              maxFret={maxFret}
              allowExport
              onChange={setChord}
            />
          ) : (
            <MelodyBuilder
              title={kind === "solo" ? "Eigenes Solo" : "Eigenes Lick"}
              content={kind === "solo" ? solo : lick}
              naming={naming}
              maxFret={maxFret}
              guitarType={guitarType}
              allowExport
              onChange={kind === "solo" ? setSolo : setLick}
            />
          )}
        </Panel>
      </main>
    </div>
  );
}
