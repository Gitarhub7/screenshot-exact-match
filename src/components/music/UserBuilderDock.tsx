import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChordBuilder, MelodyBuilder } from "@/components/music/PhraseBuilder";
import { emptyChordContent, emptyLickContent } from "@/music/core/builder";
import type { ChordContent, LickContent } from "@/music/core/content";
import { useGuitar } from "@/hooks/use-guitar";
import type { Naming } from "@/music/core/theory";
import type { GuitarType } from "@/music/guitar/fretboard";
import type { BuilderOffer } from "@/lib/builder-practice";

export function UserBuilderDock({
  offer,
  melody,
  chord,
  naming,
  maxFret,
  guitarType,
  mode,
}: {
  offer: BuilderOffer;
  melody: LickContent | null;
  chord: ChordContent | null;
  naming: Naming;
  maxFret: number;
  guitarType: GuitarType;
  mode: "major" | "minor";
}) {
  const [open, setOpen] = useState(false);
  const [draftMelody, setDraftMelody] = useState<LickContent>(
    melody ?? {
      ...emptyLickContent("lick"),
      mode,
      originalKey: mode === "major" ? "C" : "Am",
    },
  );
  const [draftChord, setDraftChord] = useState<ChordContent>(chord ?? emptyChordContent());
  const { showSpecialModes } = useGuitar();
  if (!offer) return null;

  return (
    <div className="mt-3 space-y-3">
      <Button
        variant="secondary"
        className="h-11"
        onClick={() => {
          setDraftMelody(melody ?? emptyLickContent("lick"));
          setDraftChord(chord ?? emptyChordContent());
          setOpen((value) => !value);
        }}
      >
        {offer === "adapt"
          ? "Lick anpassen"
          : offer === "chord"
            ? "Akkord bauen"
            : "Eigene Phrase planen"}
      </Button>
      {open && offer === "chord" && (
        <ChordBuilder
          content={draftChord}
          naming={naming}
          maxFret={maxFret}
          showSpecialModes={showSpecialModes}
          onChange={setDraftChord}
        />
      )}
      {open && offer !== "chord" && (
        <MelodyBuilder
          title={offer === "adapt" ? "Lick anpassen" : "Eigene Phrase"}
          content={draftMelody}
          naming={naming}
          maxFret={maxFret}
          guitarType={guitarType}
          stickyPlayer={false}
          onChange={setDraftMelody}
        />
      )}
    </div>
  );
}
