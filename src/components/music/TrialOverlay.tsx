import {
  trialOverlayPosition,
  trialOverlayStepIndex,
  trialOverlaySteps,
  type TrialOverlayPosition,
} from "@/lib/trial-overlay";
import { cn } from "@/lib/utils";

const POSITION_CLASS: Record<TrialOverlayPosition, string> = {
  nw: "top-2 left-2",
  se: "right-2 bottom-2",
  ne: "top-2 right-2",
};

interface Props {
  steps: readonly string[];
  count: number | null;
  beat: number | null;
  totalBeats: number;
}

/** One short instruction at a time, fixed size, inside the fretboard image. */
export function TrialOverlay({ steps, count, beat, totalBeats }: Props) {
  const lines = trialOverlaySteps(steps);
  if (lines.length === 0) return null;
  const index = trialOverlayStepIndex(count, beat, totalBeats, lines.length);
  const position = trialOverlayPosition(index);
  const sentence = lines[index] ?? lines[0]!;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      data-testid="trial-overlay"
      data-step={index}
      data-position={position}
    >
      <p
        className={cn(
          "absolute flex h-14 w-44 items-center overflow-hidden rounded-lg border border-primary/45 bg-background/88 px-3 text-sm leading-snug shadow-soft sm:h-14 sm:w-52",
          POSITION_CLASS[position],
        )}
        aria-live="polite"
      >
        <span className="line-clamp-2">{sentence}</span>
      </p>
    </div>
  );
}
