import { memo, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ChordDiagram } from "@/components/music/ChordDiagram";
import { Segmented } from "@/components/music/controls";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { PracticeTabs } from "@/components/music/PracticeTabs";
import { useIsMobile } from "@/hooks/use-mobile";
import type { FretboardLayers } from "@/lib/fretboard-layers";
import { realizedChordSymbol } from "@/music/core/progression";
import { chordRolePc, type ChordToneRole, type Naming } from "@/music/core/theory";
import { defaultPracticeTabRole, type PracticeTabSet } from "@/music/guitar/practice-tabs";
import type { RealizedPiece, RealizedSegment } from "@/music/guitar/realize";
import type { FretMarker } from "@/music/guitar/tab";

interface DiagramItem {
  segment: RealizedSegment;
  caption?: string;
  editLabel?: string;
  onEdit?: () => void;
}

interface Props {
  markers: FretMarker[];
  lowFret: number;
  highFret: number;
  maxFret: number;
  naming: Naming;
  boardLabel: string;
  piece: RealizedPiece;
  beat: number | null;
  diagrams: DiagramItem[];
  focusIndex: number;
  nextIndex: number | null;
  onSelectSegment?: (index: number) => void;
  layers?: FretboardLayers;
  onToggleLayer?: (id: keyof FretboardLayers) => void;
  showTargetLayer?: boolean;
  /** When set, every chord diagram marks that chord's own target tone. */
  targetRole?: ChordToneRole | null;
  /** Practice notes. When present, the Übungstab is the default. */
  uebungPiece?: RealizedPiece | null;
  overlay?: ReactNode;
  toolbar?: ReactNode;
  stageClassName?: string;
  emphasis?: boolean;
  interactive?: boolean;
  resetKey?: string | number;
  allowWholeLage?: boolean;
  onLageChange?: (lage: number | null) => void;
  /** Desktop practice: keep the tab outside the box so it can sit in view. */
  omitTab?: boolean;
  compactDiagrams?: boolean;
}

/** Compact practice box: fretboard, diagrams, tab, current/next on the diagrams. */
export const FretboardBox = memo(function FretboardBox({
  markers,
  lowFret,
  highFret,
  maxFret,
  naming,
  boardLabel,
  piece,
  beat,
  diagrams,
  focusIndex,
  nextIndex,
  onSelectSegment,
  layers,
  onToggleLayer,
  showTargetLayer = false,
  targetRole = null,
  uebungPiece = null,
  overlay,
  toolbar,
  stageClassName,
  emphasis,
  interactive = true,
  resetKey,
  allowWholeLage,
  onLageChange,
  omitTab = false,
  compactDiagrams = false,
}: Props) {
  const mobile = useIsMobile();
  const [mobilePane, setMobilePane] = useState<"diagrams" | "tab">("diagrams");

  const tabs: PracticeTabSet = useMemo(
    () => ({ uebung: uebungPiece, backing: piece }),
    [uebungPiece, piece],
  );
  const defaultRole = defaultPracticeTabRole(tabs);

  useEffect(() => {
    if (defaultRole === "uebung") setMobilePane("tab");
  }, [defaultRole]);

  const diagramTargetRole = showTargetLayer ? targetRole : null;
  const diagramTargets = useMemo(
    () =>
      diagrams.map(({ segment }) =>
        diagramTargetRole
          ? chordRolePc(segment.resolved.root, segment.resolved.quality, diagramTargetRole)
          : null,
      ),
    [diagrams, diagramTargetRole],
  );

  const legend =
    layers && onToggleLayer ? (
      <LayerLegend layers={layers} onToggle={onToggleLayer} showTarget={showTargetLayer} />
    ) : (
      <FretboardLegend withTarget={showTargetLayer} />
    );

  const diagramsRow = (
    <div
      className="flex max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-1"
      data-testid="chord-diagrams"
    >
      {diagrams.map(({ segment, caption, editLabel, onEdit }, diagramIndex) => {
        const current = segment.index === focusIndex;
        const next = nextIndex === segment.index && !current;
        const chordName = realizedChordSymbol(segment.chord, segment.resolved, naming);
        return (
          <div key={segment.index} className="flex shrink-0 flex-col items-center gap-1">
            <ChordDiagram
              voicing={segment.voicing}
              root={segment.resolved.root}
              quality={segment.resolved.quality}
              name={chordName}
              {...(caption ? { caption } : {})}
              active={current}
              next={next}
              labels="notes"
              naming={naming}
              targetPc={diagramTargets[diagramIndex] ?? null}
              compact={compactDiagrams}
              {...(onSelectSegment ? { onClick: () => onSelectSegment(segment.index) } : {})}
            />
            {onEdit && editLabel && (
              <Button variant="link" className="h-auto p-0 text-xs" onClick={onEdit}>
                {editLabel}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );

  const tabArea = <PracticeTabs tabs={tabs} naming={naming} beat={beat} />;

  return (
    <div
      className="rounded-2xl border border-primary/25 bg-card/70 px-3 py-3 shadow-soft sm:px-4 sm:py-3"
      data-testid="fretboard-box"
    >
      {toolbar}
      <div className="relative min-w-0 overflow-hidden">
        <Fretboard
          markers={markers}
          lowFret={lowFret}
          highFret={highFret}
          maxFret={maxFret}
          naming={naming}
          interactive={interactive}
          {...(resetKey !== undefined ? { resetKey } : {})}
          {...(allowWholeLage !== undefined ? { allowWholeLage } : {})}
          {...(onLageChange ? { onLageChange } : {})}
          {...(emphasis !== undefined ? { emphasis } : {})}
          {...(stageClassName ? { stageClassName } : {})}
          label={boardLabel}
        />
        {overlay}
      </div>
      <div className="mt-3">{legend}</div>

      {mobile ? (
        <div className="mt-3">
          <div className="mb-2">
            <Segmented
              variant="switch"
              label="Griffbilder oder Tab"
              className="flex w-full [&>button]:flex-auto"
              value={mobilePane}
              onChange={setMobilePane}
              options={[
                { value: "diagrams", label: "Griffbilder" },
                { value: "tab", label: "Tab" },
              ]}
            />
          </div>
          {mobilePane === "diagrams" ? diagramsRow : tabArea}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {diagramsRow}
          {!omitTab && tabArea}
        </div>
      )}
    </div>
  );
});

function LayerLegend({
  layers,
  onToggle,
  showTarget,
}: {
  layers: FretboardLayers;
  onToggle: (id: keyof FretboardLayers) => void;
  showTarget: boolean;
}) {
  const items = [
    ["root", "Grundton", "bg-primary"],
    ["tone", "Akkordtöne", "bg-tone"],
    ["scale", "Tonleiterton", "bg-fret-scale"],
    ["played", "Grifftöne", "border-2 border-played bg-tone"],
    ...(showTarget ? ([["target", "Zielton", "border-2 border-target"]] as const) : []),
  ] as const;

  return (
    <div
      role="group"
      aria-label="Ebenen auf dem Griffbrett"
      data-testid="fretboard-legend"
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
    >
      {items.map(([id, label, swatch]) => {
        const on = layers[id];
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(id)}
            className={
              on
                ? "inline-flex items-center gap-1.5 rounded-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                : "inline-flex items-center gap-1.5 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            }
          >
            <span
              aria-hidden
              className={`size-3 shrink-0 rounded-full ${swatch} ${on ? "" : "opacity-50"}`}
            />
            {label}
          </button>
        );
      })}
    </div>
  );
}
