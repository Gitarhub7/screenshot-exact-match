import { useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChordDiagram } from "@/components/music/ChordDiagram";
import { Fretboard, FretboardLegend } from "@/components/music/Fretboard";
import { TabLegend, TabView } from "@/components/music/TabView";
import { useIsMobile } from "@/hooks/use-mobile";
import type { FretboardLayers } from "@/lib/fretboard-layers";
import { cn } from "@/lib/utils";
import { chordRolePc, chordSymbol, type ChordToneRole, type Naming } from "@/music/core/theory";
import type { RealizedPiece, RealizedSegment } from "@/music/guitar/realize";
import type { FretMarker } from "@/music/guitar/tab";

export type TabContentMode = "akkordfolge" | "lick" | "solo";

const TAB_MODES: { value: TabContentMode; label: string }[] = [
  { value: "akkordfolge", label: "Akkordfolge" },
  { value: "lick", label: "Lick" },
  { value: "solo", label: "Solo" },
];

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
  lickPiece?: RealizedPiece | null;
  soloPiece?: RealizedPiece | null;
  tabMode?: TabContentMode;
  onTabMode?: (mode: TabContentMode) => void;
  /** Tabs the player may switch to. Lick/Solo stay hidden until an exercise unlocks them. */
  availableTabModes?: readonly TabContentMode[];
  overlay?: ReactNode;
  toolbar?: ReactNode;
  stageClassName?: string;
  emphasis?: boolean;
  interactive?: boolean;
  resetKey?: string | number;
  allowWholeLage?: boolean;
  onLageChange?: (lage: number | null) => void;
}

/** Compact practice box: fretboard, diagrams, tab, current/next on the diagrams. */
export function FretboardBox({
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
  lickPiece = null,
  soloPiece = null,
  tabMode = "akkordfolge",
  onTabMode,
  availableTabModes = ["akkordfolge"],
  overlay,
  toolbar,
  stageClassName,
  emphasis,
  interactive = true,
  resetKey,
  allowWholeLage,
  onLageChange,
}: Props) {
  const mobile = useIsMobile();
  const [mobilePane, setMobilePane] = useState<"diagrams" | "tab">("diagrams");

  const tabModes = TAB_MODES.filter((mode) => availableTabModes.includes(mode.value));
  const showTabSwitch = tabModes.length > 1;
  const activeTabMode = availableTabModes.includes(tabMode) ? tabMode : "akkordfolge";

  useEffect(() => {
    if (activeTabMode !== "akkordfolge") setMobilePane("tab");
  }, [activeTabMode]);

  const tabPiece =
    activeTabMode === "lick" ? lickPiece : activeTabMode === "solo" ? soloPiece : piece;
  const tabBeat = beat;
  const diagramTargetRole = showTargetLayer ? targetRole : null;

  const legend =
    layers && onToggleLayer ? (
      <LayerLegend
        layers={layers}
        onToggle={onToggleLayer}
        showTarget={showTargetLayer}
        layout={mobile ? "row" : "stack"}
      />
    ) : (
      <FretboardLegend withTarget={showTargetLayer} layout={mobile ? "row" : "stack"} />
    );

  const diagramsRow = (
    <div
      className="flex max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-1"
      data-testid="chord-diagrams"
    >
      {diagrams.map(({ segment, caption, editLabel, onEdit }) => {
        const current = segment.index === focusIndex;
        const next = nextIndex === segment.index && !current;
        const chordName = chordSymbol(segment.resolved.root, segment.resolved.quality, naming);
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
              targetPc={
                diagramTargetRole
                  ? chordRolePc(segment.resolved.root, segment.resolved.quality, diagramTargetRole)
                  : null
              }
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

  const tabArea = (
    <div className="min-w-0" data-testid="tab-area">
      {showTabSwitch && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Tab-Inhalt" className="flex flex-wrap gap-1">
            {tabModes.map((mode) => (
              <button
                key={mode.value}
                type="button"
                aria-pressed={activeTabMode === mode.value}
                onClick={() => onTabMode?.(mode.value)}
                className={cn(
                  "min-h-9 rounded-lg border px-3 text-sm font-semibold",
                  activeTabMode === mode.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-secondary",
                )}
              >
                {mode.label}
              </button>
            ))}
          </div>
          {activeTabMode !== "akkordfolge" && (
            <Button variant="outline" className="h-9" onClick={() => onTabMode?.("akkordfolge")}>
              Zurück
            </Button>
          )}
        </div>
      )}
      {tabPiece ? (
        <>
          <TabView piece={tabPiece} naming={naming} beat={tabBeat} />
          <div className="mt-2">
            <TabLegend />
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {activeTabMode === "lick" ? "Kein Lick hinterlegt." : "Kein Solo hinterlegt."}
        </p>
      )}
    </div>
  );

  return (
    <div
      className="rounded-2xl border border-primary/25 bg-card/70 px-3 py-3 shadow-soft sm:px-4 sm:py-3"
      data-testid="fretboard-box"
    >
      {toolbar}
      <div className={mobile ? "flex min-w-0 flex-col gap-2" : "flex min-w-0 items-start gap-3"}>
        {!mobile && <div className="w-[7.5rem] shrink-0 pt-1">{legend}</div>}
        <div className="relative min-w-0 flex-1 overflow-hidden">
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
      </div>
      {mobile && <div className="mt-2">{legend}</div>}

      {mobile ? (
        <div className="mt-3">
          <div role="group" aria-label="Griffbilder oder Tab" className="mb-2 flex gap-1">
            <button
              type="button"
              aria-pressed={mobilePane === "diagrams"}
              onClick={() => setMobilePane("diagrams")}
              className={cn(
                "min-h-9 flex-1 rounded-lg border px-3 text-sm font-semibold",
                mobilePane === "diagrams"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-secondary",
              )}
            >
              Griffbilder
            </button>
            <button
              type="button"
              aria-pressed={mobilePane === "tab"}
              onClick={() => setMobilePane("tab")}
              className={cn(
                "min-h-9 flex-1 rounded-lg border px-3 text-sm font-semibold",
                mobilePane === "tab"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-secondary",
              )}
            >
              Tab
            </button>
          </div>
          {mobilePane === "diagrams" ? diagramsRow : tabArea}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {diagramsRow}
          {tabArea}
        </div>
      )}
    </div>
  );
}

function LayerLegend({
  layers,
  onToggle,
  showTarget,
  layout,
}: {
  layers: FretboardLayers;
  onToggle: (id: keyof FretboardLayers) => void;
  showTarget: boolean;
  layout: "stack" | "row";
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
      data-layout={layout}
      className={
        layout === "stack" ? "flex flex-col gap-1" : "flex flex-nowrap gap-1 overflow-x-auto"
      }
    >
      {items.map(([id, label, swatch]) => (
        <button
          key={id}
          type="button"
          aria-pressed={layers[id]}
          onClick={() => onToggle(id)}
          className={
            layers[id]
              ? "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary bg-primary/15 py-0.5 pr-1.5 pl-2 text-xs font-semibold text-foreground"
              : "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-dashed border-muted-foreground/60 bg-transparent py-0.5 pr-1.5 pl-2 text-xs text-muted-foreground hover:text-foreground"
          }
        >
          <span
            aria-hidden
            className={`size-3 shrink-0 rounded-full ${swatch} ${layers[id] ? "" : "opacity-50"}`}
          />
          {label}
          <span
            aria-hidden
            className={
              layers[id]
                ? "inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                : "hidden min-w-10 items-center justify-center rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-muted-foreground sm:inline-flex"
            }
          >
            {layers[id] ? <Check className="size-3.5" strokeWidth={3} /> : "Aus"}
          </span>
        </button>
      ))}
    </div>
  );
}
