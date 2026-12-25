import type { Naming } from "@/music/core/theory";
import { chordSymbol } from "@/music/core/theory";
import { STRING_COUNT, stringName } from "@/music/guitar/fretboard";
import type { RealizedPiece } from "@/music/guitar/realize";
import { buildTab } from "@/music/guitar/tab";

interface Props {
  piece: RealizedPiece;
  naming: Naming;
  /** Current beat while playing, for the play cursor. */
  beat?: number | null;
}

const COL = 30;
const ROW = 18;
const LEFT = 22;
const TOP = 26;

/** Tablature with chord names above and rhythm values below, high e on top. */
export function TabView({ piece, naming, beat }: Props) {
  const bars = buildTab(piece);
  const height = TOP + (STRING_COUNT - 1) * ROW + 34;
  const y = (string: number) => TOP + (STRING_COUNT - 1 - string) * ROW;

  return (
    <div className="flex flex-wrap gap-y-3 font-mono" data-testid="tab">
      {bars.map((bar) => {
        const width = LEFT + bar.columns * COL + 6;
        const x = (column: number) => LEFT + (column + 0.5) * COL;
        const barStart = bar.index * piece.beatsPerBar;
        const cursor =
          beat !== null && beat !== undefined && beat >= barStart && beat < barStart + piece.beatsPerBar
            ? LEFT + ((beat - barStart) / bar.resolution) * COL
            : null;
        return (
          <svg key={bar.index} viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`Tabulatur Takt ${bar.index + 1}`}>
            {Array.from({ length: STRING_COUNT }, (_, string) => (
              <g key={string}>
                <line x1={LEFT - 6} x2={width} y1={y(string)} y2={y(string)} className="stroke-border" strokeWidth={1} />
                {bar.index === 0 && (
                  <text x={2} y={y(string) + 4} className="fill-muted-foreground text-[10px]">{stringName(string, naming)}</text>
                )}
              </g>
            ))}
            <line x1={width - 1} x2={width - 1} y1={y(5)} y2={y(0)} className="stroke-muted-foreground" strokeWidth={1} />
            {cursor !== null && <line x1={cursor} x2={cursor} y1={y(5) - 6} y2={y(0) + 6} className="stroke-primary" strokeWidth={2} />}
            {bar.chords.map((chord) => {
              const segment = piece.segments[chord.segment];
              if (!segment) return null;
              return (
                <text key={`${chord.column}-${chord.segment}`} x={x(chord.column) - 6} y={12} className="fill-primary font-sans text-[12px] font-semibold">
                  {chordSymbol(segment.resolved.root, segment.resolved.quality, naming)}
                </text>
              );
            })}
            {bar.cells.map((cell) => {
              const text = `${cell.fret}${cell.sign}`;
              return (
                <g key={`${cell.column}-${cell.string}`} data-testid="tab-note" data-string={cell.string} data-fret={cell.fret} data-midi={cell.midi}>
                  <rect x={x(cell.column) - text.length * 4 - 1} y={y(cell.string) - 7} width={text.length * 8 + 2} height={14} rx={3} className={cell.isTarget ? "fill-primary" : "fill-card"} />
                  <text x={x(cell.column)} y={y(cell.string) + 4} textAnchor="middle" className={`text-[12px] font-semibold ${cell.isTarget ? "fill-primary-foreground" : "fill-foreground"}`}>
                    {text}
                  </text>
                </g>
              );
            })}
            {bar.rhythm.map((entry) => (
              <text key={`${entry.column}-${entry.rest}`} x={x(entry.column)} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[9px]">
                {entry.rest ? `(${entry.label})` : entry.label}
              </text>
            ))}
          </svg>
        );
      })}
    </div>
  );
}

export function TabLegend() {
  return (
    <p className="text-xs text-muted-foreground">
      Unter jedem Anschlag steht der Notenwert (1/4 = Viertel, 1/8 = Achtel, Punkt = punktiert), Pausen in Klammern.
      Zeichen: h Hammer-on · p Pull-off · / Slide · b Bending · ~ Vibrato.
    </p>
  );
}
