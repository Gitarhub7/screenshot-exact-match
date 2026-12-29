import { motion } from "motion/react";
import type { FretMarker } from "@/music/guitar/tab";
import { STRING_COUNT, pitchAt } from "@/music/guitar/fretboard";
import type { Naming } from "@/music/core/theory";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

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

/** Dark wooden fretboard, low E at the bottom. Everything shown comes from the marker list. */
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
  const reduced = useReducedMotion();
  const showNut = lowFret === 0;
  const first = showNut ? 1 : lowFret;
  const fretCount = Math.max(1, highFret - first + 1);
  const cell = 76;
  const left = 42;
  const top = 22;
  const gap = 35;
  const width = left + fretCount * cell + 22;
  const height = top + (STRING_COUNT - 1) * gap + 38;
  const minWidthPx = Math.max(280, left + fretCount * 52 + 22);
  const stringY = (string: number) => top + (STRING_COUNT - 1 - string) * gap;
  const fretX = (fret: number) =>
    fret === 0 && showNut ? left - 18 : left + (fret - first + 0.5) * cell;
  const boardTop = top - 10;
  const boardHeight = (STRING_COUNT - 1) * gap + 20;

  return (
    <div className="fretboard-stage w-full max-w-full overflow-x-auto overscroll-x-contain">
      <div className="fretboard-neck bg-fretboard-edge" style={{ minWidth: minWidthPx }}>
        <svg
          role="img"
          aria-label={label}
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          className="mx-auto block h-auto w-full"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id="gitarhub-wood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.36 0.055 52)" />
              <stop offset="45%" stopColor="oklch(0.28 0.05 47)" />
              <stop offset="100%" stopColor="oklch(0.22 0.042 42)" />
            </linearGradient>
            <linearGradient id="gitarhub-edge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.26 0.04 46)" />
              <stop offset="100%" stopColor="oklch(0.16 0.03 42)" />
            </linearGradient>
            <pattern id="gitarhub-grain" width="18" height="8" patternUnits="userSpaceOnUse">
              <path
                d="M0 4 C 4 2, 8 6, 18 3"
                fill="none"
                stroke="oklch(0.2 0.03 45 / 28%)"
                strokeWidth="0.7"
              />
            </pattern>
          </defs>
          <rect x={0} y={boardTop + boardHeight} width={width} height={8} fill="url(#gitarhub-edge)" />
          <rect
            x={0}
            y={boardTop}
            width={width}
            height={boardHeight}
            rx={4}
            fill="url(#gitarhub-wood)"
          />
          <rect
            x={0}
            y={boardTop}
            width={width}
            height={boardHeight}
            rx={4}
            fill="url(#gitarhub-grain)"
          />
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
            width={showNut ? 6 : 2.5}
            height={(STRING_COUNT - 1) * gap}
            className={showNut ? "fill-tone" : "fill-fret-wire"}
          />
          {Array.from({ length: fretCount }, (_, i) => (
            <g key={i}>
              <rect
                x={left + (i + 1) * cell - 1.4}
                y={top}
                width={2.6}
                height={(STRING_COUNT - 1) * gap}
                className="fill-fret-wire"
              />
              <rect
                x={left + (i + 1) * cell - 0.4}
                y={top}
                width={0.7}
                height={(STRING_COUNT - 1) * gap}
                fill="oklch(0.92 0.01 90 / 35%)"
              />
            </g>
          ))}
          {Array.from({ length: STRING_COUNT }, (_, string) => (
            <g key={string}>
              <line
                x1={left - 3}
                x2={width - 10}
                y1={stringY(string)}
                y2={stringY(string)}
                className="stroke-guitar-string"
                strokeWidth={0.9 + (STRING_COUNT - 1 - string) * 0.34}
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
                    r={18}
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
              <motion.g
                key={`${marker.string}-${marker.midi}`}
                data-testid="fret-marker"
                data-string={marker.string}
                data-fret={marker.fret}
                data-midi={marker.midi}
                data-played={marker.played}
                data-target={marker.target}
                onClick={onSelect ? () => onSelect(marker) : undefined}
                className={onSelect ? "cursor-pointer" : undefined}
                initial={false}
                animate={{ x: cx, y: cy, opacity: marker.kind === "scale" && !marker.played && !marker.target ? 0.82 : 1 }}
                transition={reduced ? { duration: 0 } : { duration: 0.28, ease: "easeOut" }}
              >
                {marker.target && (
                  <circle
                    cx={0}
                    cy={0}
                    r={18}
                    className="target-pulse fill-none stroke-target"
                    strokeWidth={2.4}
                  />
                )}
                {isSelected && (
                  <circle
                    cx={0}
                    cy={0}
                    r={18}
                    className="fill-none stroke-foreground"
                    strokeWidth={2}
                  />
                )}
                <circle
                  cx={0}
                  cy={0}
                  r={marker.kind === "scale" ? 11.5 : 13}
                  className={fill}
                  stroke={marker.played ? "var(--played)" : marker.kind === "root" ? "oklch(0.55 0.1 70)" : "none"}
                  strokeWidth={marker.played ? 2.6 : marker.kind === "root" ? 1.2 : 0}
                />
                {showLabel && (
                  <text
                    x={0}
                    y={3.5}
                    textAnchor="middle"
                    className={`${text} text-[13px] font-semibold`}
                  >
                    {marker.label}
                  </text>
                )}
              </motion.g>
            );
          })}
        </svg>
      </div>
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
          Grundton des Akkords
        </li>
      )}
      {withChord && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-tone" />
          weiterer Akkordton
        </li>
      )}
      {withScale && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-scale-note" />
          Ton der Tonleiter
        </li>
      )}
      {withPlayed && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-played bg-tone" />
          gespielter Griff
        </li>
      )}
      {withTarget && (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full border-2 border-target" />
          Zielton
        </li>
      )}
    </ul>
  );
}
