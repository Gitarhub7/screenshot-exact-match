import { memo } from "react";
import {
  type ChordQuality,
  DEFAULT_NAMING,
  type Naming,
  type Note,
  chordNotes,
  formatNote,
  functionOverChord,
  intervalFromSemitones,
  mod,
  notePc,
} from "@/music/core/theory";
import { pcAt } from "@/music/guitar/fretboard";
import type { LabelMode } from "@/music/guitar/tab";
import type { Voicing } from "@/music/guitar/voicings";

interface Props {
  voicing: Voicing;
  root: Note;
  quality: ChordQuality;
  name: string;
  caption?: string;
  active?: boolean;
  next?: boolean;
  labels?: LabelMode | "builder";
  naming?: Naming;
  onClick?: () => void;
  /** Pitch class of a fixed exercise target tone; matching grip notes are marked. */
  targetPc?: number | null;
  /** Smaller grip for the desktop practice view. */
  compact?: boolean;
}

/** Builder grip: root and its octaves as the note name, every other tone as an interval. */
export function builderDiagramLabel(pc: number, root: Note, naming: Naming): string {
  if (pc === notePc(root)) return formatNote(root, naming);
  return intervalFromSemitones(mod(pc - notePc(root), 12));
}

function markerLabel(
  string: number,
  fret: number,
  root: Note,
  quality: ChordQuality,
  labels: LabelMode | "builder",
  naming: Naming,
): string {
  const pc = pcAt(string, fret);
  if (labels === "builder") return builderDiagramLabel(pc, root, naming);
  if (labels === "intervals") return functionOverChord(root, quality, pc);
  const note = chordNotes(root, quality).find((entry) => notePc(entry) === pc);
  return note ? formatNote(note, naming) : functionOverChord(root, quality, pc);
}

/** Chord box, low E on the left. Dots carry note names or intervals. */
export const ChordDiagram = memo(function ChordDiagram({
  voicing,
  root,
  quality,
  name,
  caption,
  active,
  next,
  labels = "notes",
  naming = DEFAULT_NAMING,
  onClick,
  targetPc = null,
  compact = false,
}: Props) {
  const base = voicing.highFret <= 4 ? 1 : voicing.lowFret;
  const rows = 4;
  const gapX = compact ? 14 : 18;
  const gapY = compact ? 18 : 24;
  const left = compact ? 20 : 26;
  const top = compact ? 24 : 30;
  const width = left + 5 * gapX + 18;
  const height = top + rows * gapY + 12;
  const x = (string: number) => left + string * gapX;
  const y = (fret: number) => top + (fret - base + 0.5) * gapY;
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick, "aria-pressed": active === true } : {})}
      data-testid="chord-diagram"
      data-frets={voicing.frets.map((fret) => (fret === null ? "x" : fret)).join("-")}
      className={`flex shrink-0 flex-col items-center rounded-lg border text-left transition-colors ${
        compact ? "px-1.5 pb-1.5 pt-2" : "px-2 pb-2 pt-3"
      } ${
        active
          ? "chord-flash border-primary bg-accent"
          : next
            ? "border-border bg-card/80"
            : "border-border bg-card"
      } ${onClick ? "hover:border-primary/60" : ""}`}
    >
      {(active || next) && (
        <span
          className={`mb-1 text-[11px] font-semibold ${active ? "text-primary" : "text-muted-foreground"}`}
        >
          {active ? "Aktuell" : "Als Nächstes"}
        </span>
      )}
      <span className={`font-display font-semibold leading-none ${compact ? "text-sm" : "text-lg"}`}>
        {name}
      </span>
      {caption && <span className="mt-1 text-[11px] text-muted-foreground">{caption}</span>}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label={
          targetPc !== null &&
          voicing.frets.some((fret, string) => fret !== null && pcAt(string, fret) === targetPc)
            ? `Griffbild ${name} mit Zielton`
            : `Griffbild ${name}`
        }
      >
        {base === 1 ? (
          <rect x={left - 1} y={top - 3} width={5 * gapX + 2} height={4} className="fill-tone" />
        ) : (
          <text
            x={left - 8}
            y={y(base) + 4}
            textAnchor="end"
            className="fill-muted-foreground font-mono text-[10px]"
          >
            {base}
          </text>
        )}
        {Array.from({ length: rows + 1 }, (_, i) => (
          <line
            key={i}
            x1={left}
            x2={left + 5 * gapX}
            y1={top + i * gapY}
            y2={top + i * gapY}
            className="stroke-fret-wire"
            strokeWidth={1}
          />
        ))}
        {Array.from({ length: 6 }, (_, string) => (
          <line
            key={string}
            x1={x(string)}
            x2={x(string)}
            y1={top}
            y2={top + rows * gapY}
            className="stroke-guitar-string"
            strokeWidth={1}
          />
        ))}
        {voicing.barre && (
          <rect
            x={x(voicing.barre.from) - 8}
            y={y(voicing.barre.fret) - 8}
            width={x(voicing.barre.to) - x(voicing.barre.from) + 16}
            height={16}
            rx={8}
            className="fill-scale-note"
          />
        )}
        {voicing.frets.map((fret, string) => {
          if (fret === null) {
            return (
              <text
                key={string}
                x={x(string)}
                y={top - 9}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px]"
              >
                ×
              </text>
            );
          }
          const pc = pcAt(string, fret);
          const func = functionOverChord(root, quality, pc);
          const label = markerLabel(string, fret, root, quality, labels, naming);
          const isRoot = func === "1";
          const isTarget = targetPc !== null && pc === targetPc;
          const fontSize = label.length > 1 ? 8 : 10;
          if (fret === 0) {
            return (
              <g key={string} data-target={isTarget ? "true" : undefined}>
                {isTarget && (
                  <circle
                    cx={x(string)}
                    cy={top - 12}
                    r={8}
                    className="target-pulse fill-none stroke-target"
                    strokeWidth={2}
                  />
                )}
                <text
                  x={x(string)}
                  y={top - 9}
                  textAnchor="middle"
                  className={`font-semibold ${isRoot ? "fill-primary" : "fill-foreground"}`}
                  fontSize={fontSize}
                >
                  {label}
                </text>
              </g>
            );
          }
          return (
            <g key={string} data-target={isTarget ? "true" : undefined}>
              {isTarget && (
                <circle
                  cx={x(string)}
                  cy={y(fret)}
                  r={11.5}
                  className="target-pulse fill-none stroke-target"
                  strokeWidth={2.2}
                />
              )}
              <circle
                cx={x(string)}
                cy={y(fret)}
                r={8.5}
                className={isRoot ? "fill-primary" : "fill-tone"}
              />
              <text
                x={x(string)}
                y={y(fret) + 3.5}
                textAnchor="middle"
                className={`font-bold ${isRoot ? "fill-primary-foreground" : "fill-tone-foreground"}`}
                fontSize={label.length > 1 ? 7.5 : 9}
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </Tag>
  );
});
