import type { FretMarker } from "@/music/guitar/tab";
import { STRING_COUNT, stringName } from "@/music/guitar/fretboard";
import type { Naming } from "@/music/core/theory";

const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];

interface Props {
  markers: FretMarker[];
  lowFret: number;
  highFret: number;
  naming: Naming;
  /** Highlighted place, e.g. the anchor for interval navigation. */
  selected?: { string: number; fret: number } | null;
  onSelect?: (marker: { string: number; fret: number; midi: number }) => void;
  label: string;
}

/** Dark fretboard, low E at the bottom. Everything shown comes from the marker list. */
export function Fretboard({ markers, lowFret, highFret, naming, selected, onSelect, label }: Props) {
  const showNut = lowFret === 0;
  const first = showNut ? 1 : lowFret;
  const fretCount = Math.max(1, highFret - first + 1);
  const cell = fretCount > 8 ? 46 : 64;
  const left = 46;
  const top = 18;
  const gap = 30;
  const width = left + fretCount * cell + 14;
  const height = top + (STRING_COUNT - 1) * gap + 40;
  const stringY = (string: number) => top + (STRING_COUNT - 1 - string) * gap;
  const fretX = (fret: number) => (fret === 0 && showNut ? left - 20 : left + (fret - first + 0.5) * cell);

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-fretboard">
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
            <circle key={fret} className="fill-inlay" cx={fretX(fret)} cy={stringY(3) + gap / 2} r={5} />
          ),
        )}
        <rect x={left - 3} y={top} width={showNut ? 5 : 2} height={(STRING_COUNT - 1) * gap} className={showNut ? "fill-tone" : "fill-fret-wire"} />
        {Array.from({ length: fretCount }, (_, i) => (
          <rect key={i} x={left + (i + 1) * cell - 1} y={top} width={2} height={(STRING_COUNT - 1) * gap} className="fill-fret-wire" />
        ))}
        {Array.from({ length: STRING_COUNT }, (_, string) => (
          <g key={string}>
            <line x1={left - 3} x2={width - 8} y1={stringY(string)} y2={stringY(string)} className="stroke-guitar-string" strokeWidth={0.8 + (STRING_COUNT - 1 - string) * 0.32} />
            <text x={8} y={stringY(string) + 4} className="fill-muted-foreground font-mono text-[11px]">
              {stringName(string, naming)}
            </text>
          </g>
        ))}
        {Array.from({ length: fretCount }, (_, i) => (
          <text key={i} x={left + (i + 0.5) * cell} y={height - 10} textAnchor="middle" className="fill-muted-foreground font-mono text-[11px]">
            {first + i}
          </text>
        ))}
        {markers.map((marker) => {
          const cx = fretX(marker.fret);
          const cy = stringY(marker.string);
          const isSelected = selected?.string === marker.string && selected.fret === marker.fret;
          const fill =
            marker.kind === "root" ? "fill-primary" : marker.kind === "tone" ? "fill-tone" : "fill-scale-note";
          const text =
            marker.kind === "root" ? "fill-primary-foreground" : marker.kind === "tone" ? "fill-tone-foreground" : "fill-foreground";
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
                <circle cx={cx} cy={cy} r={17} className="target-pulse fill-none stroke-primary" strokeWidth={2} strokeDasharray="4 3" />
              )}
              {isSelected && <circle cx={cx} cy={cy} r={17} className="fill-none stroke-foreground" strokeWidth={2} />}
              <circle cx={cx} cy={cy} r={12} className={fill} stroke={marker.played ? "var(--played)" : "none"} strokeWidth={marker.played ? 2.5 : 0} />
              <text x={cx} y={cy + 4} textAnchor="middle" className={`${text} text-[11px] font-semibold`}>
                {marker.label}
              </text>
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
      {withChord && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-primary" />Grundton</li>}
      {withChord && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-tone" />Akkordton</li>}
      {withScale && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-scale-note" />Tonleiterton</li>}
      {withPlayed && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full border-2 border-played bg-tone" />gegriffen</li>}
      {withTarget && <li className="flex items-center gap-1.5"><span className="size-3 rounded-full border-2 border-dashed border-primary" />Zielton</li>}
    </ul>
  );
}
