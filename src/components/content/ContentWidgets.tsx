import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChordDiagram } from "@/components/music/ChordDiagram";
import { Fretboard } from "@/components/music/Fretboard";
import { TabView } from "@/components/music/TabView";
import { DEFAULT_KEY_ID, DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import { templatesQuery } from "@/lib/data";
import type { ContentBlock } from "@/lib/page-content";
import { lickTemplates, progressionTemplates, soloTemplates, chordTemplates } from "@/lib/templates";
import { chordSymbol, keyFromPc, parseKeyId } from "@/music/core/theory";
import { DEFAULT_POSITION, realizeLick, realizeProgression } from "@/music/guitar/realize";
import { chordFocus } from "@/music/guitar/tab";
import { lageWindow } from "@/lib/neck-view";

/** Live chord, fretboard or tab from the engine or a stored template. */
export function ContentWidget({ block }: { block: ContentBlock }) {
  const templates = useQuery(templatesQuery);
  const key = parseKeyId(DEFAULT_KEY_ID) ?? keyFromPc(9, "minor");
  const maxFret = 15;
  const position = DEFAULT_POSITION.basis.western;
  const rows = templates.data ?? [];

  const piece = useMemo(() => {
    if (block.type !== "fretboard" && block.type !== "tab" && block.type !== "chord") return null;
    if (block.type === "tab" && block.source === "db" && block.templateId) {
      const lick = lickTemplates(rows).find((entry) => entry.template.id === block.templateId);
      const solo = soloTemplates(rows).find((entry) => entry.template.id === block.templateId);
      const melody = lick ?? solo;
      if (melody) {
        try {
          return realizeLick(melody.content, key, { maxFret, position });
        } catch {
          return null;
        }
      }
    }
    const progression =
      (block.source === "db" && "templateId" in block && block.templateId
        ? progressionTemplates(rows).find((entry) => entry.template.id === block.templateId)
        : null) ??
      progressionTemplates(rows).find((entry) => entry.template.id === DEFAULT_PROGRESSION_ID) ??
      progressionTemplates(rows)[0];
    if (!progression) return null;
    try {
      return realizeProgression(progression.content, key, {
        variant: "basis",
        meter: "4/4",
        barsPerChord: 1,
        maxFret,
        position,
      });
    } catch {
      return null;
    }
  }, [block, rows, key, position]);

  if (block.type === "chord") {
    const chordRow =
      block.source === "db" && block.templateId
        ? chordTemplates(rows).find((entry) => entry.template.id === block.templateId)
        : null;
    const segment = piece?.segments[0];
    if (chordRow) {
      const root = segment?.resolved.root;
      const quality = segment?.resolved.quality;
      if (root && quality && segment) {
        return (
          <ChordDiagram
            voicing={segment.voicing}
            root={root}
            quality={quality}
            name={chordRow.template.title}
            labels="notes"
          />
        );
      }
    }
    if (!segment) return <p className="text-sm text-muted-foreground">Akkorddiagramm folgt.</p>;
    return (
      <ChordDiagram
        voicing={segment.voicing}
        root={segment.resolved.root}
        quality={segment.resolved.quality}
        name={block.chord ?? chordSymbol(segment.resolved.root, segment.resolved.quality)}
        labels="notes"
      />
    );
  }

  if (block.type === "fretboard") {
    if (!piece) return <p className="text-sm text-muted-foreground">Griffbrett folgt.</p>;
    const [low, high] = lageWindow(position, maxFret);
    const focus = chordFocus(piece, 0, {
      labels: "notes",
      naming: "international",
      targetRole: "third",
      fullNeck: true,
    });
    return (
      <Fretboard
        markers={focus.markers}
        lowFret={low}
        highFret={high}
        maxFret={maxFret}
        naming="international"
        interactive
        label="Griffbrett aus dem Inhalt"
      />
    );
  }

  if (block.type === "tab") {
    if (!piece) return <p className="text-sm text-muted-foreground">Tab folgt.</p>;
    return <TabView piece={piece} naming="international" />;
  }

  return null;
}
