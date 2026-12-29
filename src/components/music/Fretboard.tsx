import type { FretMarker } from "@/music/guitar/tab";
import { STRING_COUNT, pitchAt } from "@/music/guitar/fretboard";
import type { Naming } from "@/music/core/theory";

const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const MARKER_STYLE = {
  root: { fill: "fill-primary", text: "fill-primary-foreground" },
  tone: { fill: "fill-tone", text: "fill-tone-foreground" },
  scale: { fill: "fill-scale-note", text: "fill-foreground" },
} as const;

interface Props {
  markers: FretMarker[];
  lowFret: number;
  highFret: number;
  naming: Naming;
  /** Highlighted place, e.g. the anchor for interval navigation. */
  selected?: { string: number; fret: number } | null;
  onSelect?: (marker: { string: number; fret: number; midi: number }) => void;
  label: string;
  showLabels?: boolean;
  /** Positions whose names stay visible while the other labels are hidden. */
  revealed?: { string: number; fret: number }[];
  /** Allow clicks on every fret, including places without a visible marker. */
  pickAny?: boolean;
}

/** Dark fretboard, low E at the bottom. Everything shown comes from the marker list. */
export function Fretboard({
  markers,
  lowFret,
  highFret,
  selected,
  onSelect,
  label,
  showLabels = true,
  revealed = [],
  pickAny = false,
}: Props) {
  const showNut = lowFret === 0;
  const first = showNut ? 1 : lowFret;
  const fretCount = Math.max(1, highFret - first + 1);
  const cell = fretCount > 8 ? 58 : 76;
  const left = 38;
  const top = 18;
  const gap = 35;
  const width = left + fretCount * cell + 14;
  const height = top + (STRING_COUNT - 1) * gap + 34;
  const stringY = (string: number) => top + (STRING_COUNT - 1 - string) * gap;
  const fretX = (fret: number) =>
    fret === 0 && showNut ? left - 18 : left + (fret - first + 0.5) * cell;

  return (
    <div className="w-fit max-w-full overflow-x-auto rounded-lg border border-border bg-fretboard">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="block max-w-none"
        style={{ minWidth: Math.min(width, 320) }}
      >
        {INLAYS.filter((fret) => fret >= first && fret <= highFret).map((fret) =>
          fret % 12 === 0 ? (
            <g key={fret} className="fill-inlay">
              <circle cx={fretX(fret)} cy={stringY(4) + gap / 2} r={5} />
              <circle cx={fretX(fret)} cy={stringY(2) + gap / 2} r={5} />
            </g>
          ) : (
            <circle
              key={fret}
              className="fill-inlay"
              cx={fretX(fret)}
              cy={stringY(3) + gap / 2}
              r={5}
            />
          ),
        )}
        <rect
          x={left - 3}
          y={top}
          width={showNut ? 5 : 2}
          height={(STRING_COUNT - 1) * gap}
          className={showNut ? "fill-tone" : "fill-fret-wire"}
        />
        {Array.from({ length: fretCount }, (_, i) => (
          <rect
            key={i}
            x={left + (i + 1) * cell - 1}
            y={top}
            width={2}
            height={(STRING_COUNT - 1) * gap}
            className="fill-fret-wire"
          />
        ))}
        {Array.from({ length: STRING_COUNT }, (_, string) => (
          <g key={string}>
            <line
              x1={left - 3}
              x2={width - 8}
              y1={stringY(string)}
              y2={stringY(string)}
              className="stroke-guitar-string"
              strokeWidth={0.8 + (STRING_COUNT - 1 - string) * 0.32}
            />
          </g>
        ))}
        {Array.from({ length: fretCount }, (_, i) => (
          <text
            key={i}
            x={left + (i + 0.5) * cell}
            y={height - 8}
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[10px]"
          >
            {first + i}
          </text>
        ))}
        {pickAny &&
          onSelect &&
          Array.from({ length: STRING_COUNT }, (_, string) =>
            Array.from({ length: highFret - (showNut ? 0 : first) + 1 }, (_, index) => {
              const fret = (showNut ? 0 : first) + index;
              return (
                <circle
                  key={`pick-${string}-${fret}`}
                  cx={fretX(fret)}
                  cy={stringY(string)}
                  r={16}
                  className="cursor-pointer fill-transparent"
                  onClick={() => onSelect({ string, fret, midi: pitchAt(string, fret) })}
                />
              );
            }),
          )}
        {markers.map((marker) => {
          const cx = fretX(marker.fret);
          const cy = stringY(marker.string);
          const isSelected = selected?.string === marker.string && selected.fret === marker.fret;
          const showLabel =
            showLabels ||
            revealed.some((place) => place.string === marker.string && place.fret === marker.fret);
          const { fill, text } = MARKER_STYLE[marker.kind];
          return (
            <g
              key={`${marker.string}-${marker.fret}`}
              data-testid="fret-marker"
              data-string={marker.string}
              data-fret={marker.fret}
              data-midi={marker.midi}
              data-played={marker.played}
              data-target={marker.target}
              onClick={onSelect ? () => onSelect(marker) : undefined}
              className={onSelect ? "cursor-pointer" : undefined}
              opacity={marker.kind === "scale" && !marker.played && !marker.target ? 0.75 : 1}
            >
              {marker.target && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={18}
                  className="target-pulse fill-none stroke-primary"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                />
              )}
              {isSelected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={18}
                  className="fill-none stroke-foreground"
                  strokeWidth={2}
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={13}
                className={fill}
                stroke={marker.played ? "var(--played)" : "none"}
                strokeWidth={marker.played ? 2.5 : 0}
              />
              {showLabel && (
                <text
                  x={cx}
                  y={cy + 3.5}
                  textAnchor="middle"
                  className={`${text} text-[11px] font-semibold`}
                >
                  {marker.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function FretboardLegend({
  withTarget = true,
  withPlayed = true,
  withScale = true,
  withChord = true,
}: {
  withTarget?: boolean;
  withPlayed?: boolean;
  withScale?: boolean;
  withChord?: boolean;
}) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {withChord && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-primary" />
          Grundton
        </li>
      )}
      {withChord && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-tone" />
          Akkordton
        </li>
      )}
      {withScale && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-scale-note" />
          Tonleiterton
        </li>
      )}
      {withPlayed && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-played bg-tone" />
          gegriffen
        </li>
      )}
      {withTarget && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-dashed border-primary" />
          Zielton
        </li>
      )}
    </ul>
  );
}
