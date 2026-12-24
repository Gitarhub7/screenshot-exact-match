/**
 * Web Audio playback of audio events. All sound is synthesized from events;
 * there are no audio files. The context is only created after a user gesture.
 */
import { type Meter, METERS, secondsPerBeat } from "../core/progression";
import { midiToFrequency } from "../guitar/fretboard";
import { type AudioEvent, clickEvents } from "./schedule";

export interface PlaybackOptions {
  events: AudioEvent[];
  totalBeats: number;
  bpm: number;
  meter: Meter;
  countInBars: number;
  metronome: boolean;
  loop: boolean;
  /** Called on every animation frame with the current beat (negative during count-in). */
  onBeat?: (beat: number) => void;
  onEnd?: () => void;
}

let context: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

export function audioSupported(): boolean {
  return typeof window !== "undefined" && typeof window.AudioContext !== "undefined";
}

async function ensureContext(): Promise<AudioContext> {
  if (!audioSupported()) throw new Error("Dein Browser unterstützt keine Audio-Wiedergabe.");
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.8;
    const compressor = context.createDynamicsCompressor();
    master.connect(compressor).connect(context.destination);
  }
  if (context.state !== "running") await context.resume();
  return context;
}

function noise(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    // deterministic pseudo noise
    let seed = 12345;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      data[i] = seed / 2147483648 - 1;
    }
  }
  return noiseBuffer;
}

function playEvent(ctx: AudioContext, out: AudioNode, event: AudioEvent, at: number, seconds: number) {
  const gain = ctx.createGain();
  gain.connect(out);
  const frequency = event.frequency ?? (event.midi !== undefined ? midiToFrequency(event.midi) : 440);

  if (event.instrument === "guitar") {
    const start = at + (event.string ?? 0) * 0.012;
    const length = Math.max(0.25, seconds * 1.1);
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    const body = ctx.createOscillator();
    body.type = "triangle";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(6000, frequency * 6), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(300, frequency * 1.5), start + length);
    for (const o of [osc, body]) {
      o.frequency.setValueAtTime(frequency, start);
      if (event.articulation === "bend") {
        const target = frequency * Math.pow(2, (event.bendSemitones ?? 2) / 12);
        o.frequency.linearRampToValueAtTime(target, start + Math.min(0.35, length * 0.5));
      }
      if (event.articulation === "slide") {
        o.frequency.setValueAtTime(frequency * Math.pow(2, -2 / 12), start);
        o.frequency.linearRampToValueAtTime(frequency, start + 0.08);
      }
    }
    if (event.articulation === "vibrato") {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.setValueAtTime(0, start);
      depth.gain.linearRampToValueAtTime(frequency * 0.012, start + 0.25);
      lfo.connect(depth);
      depth.connect(osc.frequency);
      depth.connect(body.frequency);
      lfo.start(start);
      lfo.stop(start + length + 0.05);
    }
    const soft = event.articulation === "hammer" || event.articulation === "pull";
    const peak = soft ? 0.07 : 0.11;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + (soft ? 0.02 : 0.005));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.45;
    osc.connect(oscGain).connect(filter);
    body.connect(filter);
    filter.connect(gain);
    osc.start(start);
    body.start(start);
    osc.stop(start + length + 0.05);
    body.stop(start + length + 0.05);
    return;
  }

  if (event.instrument === "bass") {
    const length = Math.max(0.2, seconds * 0.9);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(frequency, at);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 500;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.32, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(filter).connect(gain);
    osc.start(at);
    osc.stop(at + length + 0.05);
    return;
  }

  if (event.instrument === "kick") {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(130, at);
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.12);
    gain.gain.setValueAtTime(0.5, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
    osc.connect(gain);
    osc.start(at);
    osc.stop(at + 0.25);
    return;
  }

  if (event.instrument === "snare" || event.instrument === "hat") {
    const source = ctx.createBufferSource();
    source.buffer = noise(ctx);
    const filter = ctx.createBiquadFilter();
    const isSnare = event.instrument === "snare";
    filter.type = isSnare ? "bandpass" : "highpass";
    filter.frequency.value = isSnare ? 1800 : 7000;
    const length = isSnare ? 0.16 : 0.04;
    gain.gain.setValueAtTime(isSnare ? 0.22 : 0.07, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain);
    source.start(at);
    source.stop(at + length + 0.02);
    return;
  }

  // metronome click
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.value = event.instrument === "accent" ? 1568 : 1046;
  gain.gain.setValueAtTime(event.instrument === "accent" ? 0.16 : 0.1, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  osc.connect(gain);
  osc.start(at);
  osc.stop(at + 0.06);
}

export interface Playback {
  stop: () => void;
}

/** Plays one audio event right away (e.g. tapping a note on the fretboard). */
export async function playNote(midi: number): Promise<void> {
  const ctx = await ensureContext();
  if (!master) return;
  playEvent(ctx, master, { time: 0, duration: 1, instrument: "guitar", midi }, ctx.currentTime + 0.02, 0.8);
}

/** Plays several notes as a strum. */
export async function playChord(midis: number[]): Promise<void> {
  const ctx = await ensureContext();
  if (!master) return;
  midis.forEach((midi, string) =>
    playEvent(ctx, master as GainNode, { time: 0, duration: 2, instrument: "guitar", midi, string }, ctx.currentTime + 0.02, 1.6),
  );
}

export async function startPlayback(options: PlaybackOptions): Promise<Playback> {
  const ctx = await ensureContext();
  const out = ctx.createGain();
  out.connect(master as GainNode);
  const spb = secondsPerBeat(options.bpm, options.meter);
  const beatsPerBar = METERS[options.meter].beatsPerBar;
  const countInBeats = options.countInBars * beatsPerBar;
  const clicks = clickEvents(options.meter);
  const events = [...options.events].sort((a, b) => a.time - b.time);
  const origin = ctx.currentTime + 0.12 + countInBeats * spb;

  for (let bar = 0; bar < options.countInBars; bar++) {
    for (const click of clicks) {
      playEvent(ctx, out, click, origin + (click.time - countInBeats + bar * beatsPerBar) * spb, 0.05);
    }
  }

  let stopped = false;
  let loopIndex = 0;
  let eventIndex = 0;
  let clickBar = 0;
  const bars = Math.round(options.totalBeats / beatsPerBar);
  const loopSeconds = options.totalBeats * spb;

  const schedule = () => {
    if (stopped) return;
    const horizon = ctx.currentTime + 0.2;
    for (;;) {
      if (!options.loop && loopIndex > 0) break;
      const loopStart = origin + loopIndex * loopSeconds;
      let advanced = false;
      while (eventIndex < events.length) {
        const event = events[eventIndex];
        if (!event) break;
        const at = loopStart + event.time * spb;
        if (at > horizon) break;
        playEvent(ctx, out, event, Math.max(at, ctx.currentTime), event.duration * spb);
        eventIndex++;
        advanced = true;
      }
      if (options.metronome) {
        while (clickBar < bars) {
          const barStart = loopStart + clickBar * beatsPerBar * spb;
          if (barStart > horizon) break;
          for (const click of clicks) playEvent(ctx, out, click, Math.max(barStart + click.time * spb, ctx.currentTime), 0.05);
          clickBar++;
          advanced = true;
        }
      }
      const eventsDone = eventIndex >= events.length;
      const clicksDone = !options.metronome || clickBar >= bars;
      if (eventsDone && clicksDone && loopStart + loopSeconds <= horizon + loopSeconds) {
        if (loopStart + loopSeconds > horizon) break;
        loopIndex++;
        eventIndex = 0;
        clickBar = 0;
        continue;
      }
      if (!advanced) break;
    }
  };

  const timer = window.setInterval(schedule, 40);
  schedule();

  let frame = 0;
  const tick = () => {
    if (stopped) return;
    const elapsed = (ctx.currentTime - origin) / spb;
    if (!options.loop && elapsed >= options.totalBeats) {
      stop();
      options.onEnd?.();
      return;
    }
    options.onBeat?.(elapsed < 0 ? elapsed : elapsed % options.totalBeats);
    frame = window.requestAnimationFrame(tick);
  };
  frame = window.requestAnimationFrame(tick);

  function stop() {
    if (stopped) return;
    stopped = true;
    window.clearInterval(timer);
    window.cancelAnimationFrame(frame);
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    window.setTimeout(() => out.disconnect(), 200);
  }
  return { stop };
}
