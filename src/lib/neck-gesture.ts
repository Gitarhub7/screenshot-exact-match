export type WheelAxis = "x" | "y";

export interface WheelInput {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  shiftKey: boolean;
}

/** Wheel events closer together than this belong to one gesture. */
export const WHEEL_GESTURE_GAP = 160;
/** Time constant of the glide after a swipe, in ms. */
export const GLIDE_DECAY = 280;
/** Furthest a glide may carry the view, in frets. */
export const MAX_GLIDE_SLOTS = 4;
const MIN_GLIDE_SPEED = 0.25;
const MAX_GLIDE_SPEED = 3;
const SAMPLE_WINDOW = 100;

export function wheelPixels(delta: number, deltaMode: number): number {
  if (deltaMode === 1) return delta * 32;
  if (deltaMode === 2) return delta * 400;
  return delta;
}

/**
 * Decides whether a wheel event pans the neck. Returns the horizontal distance
 * in pixels, or null when the page should scroll as usual. `locked` is the axis
 * an ongoing gesture already chose, so small diagonal jitter cannot flip it.
 */
export function wheelPan(
  input: WheelInput,
  locked: WheelAxis | null = null,
): { axis: WheelAxis; pan: number | null } {
  const dx = wheelPixels(input.deltaX, input.deltaMode);
  const dy = wheelPixels(input.deltaY, input.deltaMode);
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (input.shiftKey) {
    const pan = ax >= ay ? dx : dy;
    return pan === 0 ? { axis: "y", pan: null } : { axis: "x", pan };
  }
  let horizontal: boolean;
  if (locked === "x") horizontal = ax > 0 && ax * 2 >= ay;
  else if (locked === "y") horizontal = ax >= 2 && ax > ay * 2;
  else horizontal = ax > 0 && ax > ay * 1.2;
  return horizontal ? { axis: "x", pan: dx } : { axis: "y", pan: null };
}

export interface DragSample {
  x: number;
  t: number;
}

/** Release speed in px/ms from the most recent samples; 0 when the finger had stopped. */
export function releaseVelocity(samples: DragSample[], now: number): number {
  const last = samples.at(-1);
  if (!last || now - last.t > 60) return 0;
  const first = samples.find((sample) => last.t - sample.t <= SAMPLE_WINDOW);
  if (!first) return 0;
  const elapsed = last.t - first.t;
  if (elapsed < 8) return 0;
  const speed = (last.x - first.x) / elapsed;
  if (Math.abs(speed) < MIN_GLIDE_SPEED) return 0;
  return clamp(speed, -MAX_GLIDE_SPEED, MAX_GLIDE_SPEED);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
