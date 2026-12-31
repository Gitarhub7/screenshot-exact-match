import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChordBuilder, MelodyBuilder } from "@/components/music/PhraseBuilder";
import { TabView } from "@/components/music/TabView";
import { emptyChordContent, emptyLickContent, hasFixedMelody } from "@/music/core/builder";
import type { ChordContent, LickContent } from "@/music/core/content";
import type { Naming } from "@/music/core/theory";
import type { GuitarType } from "@/music/guitar/fretboard";
import { realizeChordContent, realizeLick } from "@/music/guitar/realize";
import { keyFromPc } from "@/music/core/theory";
import type { BuilderOffer } from "@/lib/builder-practice";

export function UserBuilderDock({
  offer,
  melody,
  chord,
  naming,
  maxFret,
  guitarType,
  keyPc,
  mode,
  position,
}: {
  offer: BuilderOffer;
  melody: LickContent | null;
  chord: ChordContent | null;
  naming: Naming;
  maxFret: number;
  guitarType: GuitarType;
  keyPc: number;
  mode: "major" | "minor";
  position: number;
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
  if (!offer) return null;

  const shown = melody && hasFixedMelody(melody) ? melody : null;
  let piece = null;
  if (shown) {
    try {
      piece = realizeLick(shown, keyFromPc(keyPc, shown.mode), { maxFret, position });
    } catch {
      piece = null;
    }
  } else if (chord) {
    try {
      piece = realizeChordContent(chord, keyFromPc(keyPc, chord.mode), { maxFret, position });
    } catch {
      piece = null;
    }
  }

  return (
    <div className="mt-3 space-y-3">
      {piece && (
        <div className="max-w-full overflow-x-auto">
          <p className="mb-2 text-sm font-medium">{shown ? "Festgelegte Melodie" : "Festgelegter Griff"}</p>
          <TabView piece={piece} naming={naming} />
        </div>
      )}
      <Button
        variant="secondary"
        className="h-11"
        onClick={() => {
          setDraftMelody(melody ?? emptyLickContent("lick"));
          setDraftChord(chord ?? emptyChordContent());
          setOpen((value) => !value);
        }}
      >
        {offer === "adapt" ? "Lick anpassen" : offer === "chord" ? "Akkord bauen" : "Eigene Phrase planen"}
      </Button>
      {open && offer === "chord" && (
        <ChordBuilder
          content={draftChord}
          naming={naming}
          maxFret={maxFret}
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
          onChange={setDraftMelody}
        />
      )}
    </div>
  );
}
