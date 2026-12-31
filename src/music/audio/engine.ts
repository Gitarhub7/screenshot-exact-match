/**
 * Web Audio playback of audio events. All sound is synthesized from events;
 * there are no audio files. The context is only created after a user gesture.
 */
import { type Meter, METERS, secondsPerBeat } from "../core/progression";
import { midiToFrequency, type GuitarType } from "../guitar/fretboard";
import { type AudioEvent, clickEvents } from "./schedule";

export interface PlaybackOptions {
  events: AudioEvent[];
  totalBeats: number;
  bpm: number;
  meter: Meter;
  countInBars: number;
  metronome: boolean;
  loop: boolean;
  guitarType?: GuitarType;
  /** Called on every animation frame with the current beat (negative during count-in). */
  onBeat?: (beat: number) => void;
  onEnd?: () => void;
}

let context: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let electricCurve: Float32Array<ArrayBuffer> | null = null;

type AudioContextConstructor = new () => AudioContext;

function audioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? host.webkitAudioContext ?? null;
}

export function audioSupported(): boolean {
  return audioContextConstructor() !== null;
}

function createGraph(ctx: AudioContext): GainNode {
  const gain = ctx.createGain();
  gain.gain.value = 0.72;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 12;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.18;
  gain.connect(compressor).connect(ctx.destination);
  return gain;
}

/** Creates and resumes the audio context during a tap, before any await. */
export function unlockAudio(): void {
  const Ctor = audioContextConstructor();
  if (!Ctor) return;
  if (!context) {
    context = new Ctor();
    master = createGraph(context);
  }
  if (context.state !== "running") void context.resume();
}

async function ensureContext(): Promise<AudioContext> {
  if (!audioSupported()) throw new Error("Dein Browser unterstützt keine Audio-Wiedergabe.");
  unlockAudio();
  if (!context) throw new Error("Dein Browser unterstützt keine Audio-Wiedergabe.");
  if (context.state !== "running") await context.resume();
  if (context.state !== "running") {
    throw new Error("Audio konnte nicht gestartet werden.");
  }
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

function lightDistortionCurve(): Float32Array<ArrayBuffer> {
  if (!electricCurve) {
    const curve = new Float32Array(256);
    for (let i = 0; i < curve.length; i++) {
      const x = (i * 2) / (curve.length - 1) - 1;
      curve[i] = Math.tanh(x * 1.35);
    }
    electricCurve = curve;
  }
  return electricCurve;
}

function playGuitar(
  ctx: AudioContext,
  out: AudioNode,
  event: AudioEvent,
  at: number,
  seconds: number,
  guitarType: GuitarType,
) {
  const gain = ctx.createGain();
  gain.connect(out);
  const frequency = event.frequency ?? (event.midi !== undefined ? midiToFrequency(event.midi) : 440);
  const start = at + (event.string ?? 0) * 0.011;
  const western = guitarType !== "electric";
  const held = Math.max(western ? 0.32 : 0.22, seconds * (western ? 1.25 : 1.05));
  const length =
    event.articulation === "staccato"
      ? Math.min(held, 0.12)
      : event.articulation === "letRing"
        ? held * 1.45
        : held;
  const osc = ctx.createOscillator();
  osc.type = western ? "triangle" : "sawtooth";
  const body = ctx.createOscillator();
  body.type = western ? "sine" : "triangle";
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = western ? 0.8 : 0.6;
  const openHz = western ? Math.min(2400, frequency * 4.2) : Math.min(4200, frequency * 7);
  const closeHz = western ? Math.max(280, frequency * 1.15) : Math.max(420, frequency * 1.8);
  filter.frequency.setValueAtTime(openHz, start);
  filter.frequency.exponentialRampToValueAtTime(closeHz, start + length);
  for (const o of [osc, body]) {
    o.frequency.setValueAtTime(frequency, start);
    if (event.articulation === "bend") {
      const target = frequency * Math.pow(2, (event.bendSemitones ?? 2) / 12);
      o.frequency.linearRampToValueAtTime(target, start + Math.min(0.35, length * 0.5));
    }
    if (event.articulation === "preBend") {
      const target = frequency * Math.pow(2, (event.bendSemitones ?? 2) / 12);
      o.frequency.setValueAtTime(target, start);
    }
    if (event.articulation === "release") {
      const from = frequency * Math.pow(2, (event.bendSemitones ?? 2) / 12);
      o.frequency.setValueAtTime(from, start);
      o.frequency.linearRampToValueAtTime(frequency, start + Math.min(0.28, length * 0.45));
    }
    if (event.articulation === "slide") {
      o.frequency.setValueAtTime(frequency * Math.pow(2, -2 / 12), start);
      o.frequency.linearRampToValueAtTime(frequency, start + 0.08);
    }
  }
  if (event.articulation === "vibrato" || event.articulation === "trill") {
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
  const muted = event.articulation === "palmMute" || event.articulation === "ghost";
  const soft =
    event.articulation === "hammer" ||
    event.articulation === "pull" ||
    event.articulation === "tapping" ||
    muted;
  const peak = muted
    ? western
      ? 0.05
      : 0.045
    : western
      ? soft
        ? 0.08
        : 0.12
      : soft
        ? 0.07
        : 0.1;
  if (muted) {
    filter.frequency.setValueAtTime(Math.max(180, frequency * 0.9), start);
  }
  if (event.articulation === "harmonic") {
    osc.type = "sine";
    body.type = "sine";
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + (soft ? 0.018 : western ? 0.008 : 0.004));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  const oscGain = ctx.createGain();
  oscGain.gain.value = western ? 0.38 : 0.28;
  const bodyGain = ctx.createGain();
  bodyGain.gain.value = western ? 0.72 : 0.55;
  osc.connect(oscGain);
  body.connect(bodyGain);
  if (western) {
    oscGain.connect(filter);
    bodyGain.connect(filter);
    filter.connect(gain);
  } else {
    const shaper = ctx.createWaveShaper();
    shaper.curve = lightDistortionCurve();
    shaper.oversample = "2x";
    oscGain.connect(shaper);
    bodyGain.connect(shaper);
    shaper.connect(filter);
    filter.connect(gain);
  }
  osc.start(start);
  body.start(start);
  osc.stop(start + length + 0.05);
  body.stop(start + length + 0.05);
}

function playClick(ctx: AudioContext, out: AudioNode, event: AudioEvent, at: number) {
  const accent = event.instrument === "accent";
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = accent ? 1760 : 1244;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.28 : 0.18, at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + 0.05);

  const tick = ctx.createBufferSource();
  tick.buffer = noise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = accent ? 3500 : 4500;
  const tickGain = ctx.createGain();
  tickGain.gain.setValueAtTime(accent ? 0.12 : 0.08, at);
  tickGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.02);
  tick.connect(filter).connect(tickGain).connect(out);
  tick.start(at);
  tick.stop(at + 0.025);
}

function playEvent(
  ctx: AudioContext,
  out: AudioNode,
  event: AudioEvent,
  at: number,
  seconds: number,
  guitarType: GuitarType,
) {
  if (event.instrument === "guitar") {
    playGuitar(ctx, out, event, at, seconds, guitarType);
    return;
  }

  if (event.instrument === "click" || event.instrument === "accent") {
    playClick(ctx, out, event, at);
    return;
  }

  const gain = ctx.createGain();
  gain.connect(out);
  const frequency = event.frequency ?? (event.midi !== undefined ? midiToFrequency(event.midi) : 440);

  if (event.instrument === "bass") {
    const length = Math.max(0.2, seconds * 0.9);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(frequency, at);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 500;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.28, at + 0.01);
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
    gain.gain.setValueAtTime(0.42, at);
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
    gain.gain.setValueAtTime(isSnare ? 0.18 : 0.06, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain);
    source.start(at);
    source.stop(at + length + 0.02);
  }
}

export interface Playback {
  stop: () => void;
}

/** Plays one audio event right away (e.g. tapping a note on the fretboard). */
export async function playNote(midi: number, guitarType: GuitarType = "western"): Promise<void> {
  const ctx = await ensureContext();
  if (!master) return;
  playEvent(
    ctx,
    master,
    { time: 0, duration: 1, instrument: "guitar", midi },
    ctx.currentTime + 0.02,
    0.8,
    guitarType,
  );
}

/** Plays several notes as a strum. */
export async function playChord(midis: number[], guitarType: GuitarType = "western"): Promise<void> {
  const ctx = await ensureContext();
  if (!master) return;
  midis.forEach((midi, string) =>
    playEvent(
      ctx,
      master as GainNode,
      { time: 0, duration: 2, instrument: "guitar", midi, string },
      ctx.currentTime + 0.02,
      1.6,
      guitarType,
    ),
  );
}

export async function startPlayback(options: PlaybackOptions): Promise<Playback> {
  const ctx = await ensureContext();
  const guitarType = options.guitarType ?? "western";
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(master as GainNode);
  const spb = secondsPerBeat(options.bpm, options.meter);
  const beatsPerBar = METERS[options.meter].beatsPerBar;
  const countInBeats = options.countInBars * beatsPerBar;
  const clicks = clickEvents(options.meter);
  const events = [...options.events].sort((a, b) => a.time - b.time);
  const origin = ctx.currentTime + 0.1 + countInBeats * spb;
  const lookAhead = 0.35;

  for (let bar = 0; bar < options.countInBars; bar++) {
    for (const click of clicks) {
      playEvent(
        ctx,
        out,
        click,
        origin + (click.time - countInBeats + bar * beatsPerBar) * spb,
        0.05,
        guitarType,
      );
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
    const horizon = ctx.currentTime + lookAhead;
    for (;;) {
      if (!options.loop && loopIndex > 0) break;
      const loopStart = origin + loopIndex * loopSeconds;
      let advanced = false;
      while (eventIndex < events.length) {
        const event = events[eventIndex];
        if (!event) break;
        const at = loopStart + event.time * spb;
        if (at > horizon) break;
        if (at >= ctx.currentTime - 0.03) {
          playEvent(ctx, out, event, at, event.duration * spb, guitarType);
        }
        eventIndex++;
        advanced = true;
      }
      if (options.metronome) {
        while (clickBar < bars) {
          const barStart = loopStart + clickBar * beatsPerBar * spb;
          if (barStart > horizon) break;
          for (const click of clicks) {
            const at = barStart + click.time * spb;
            if (at >= ctx.currentTime - 0.03) playEvent(ctx, out, click, at, 0.05, guitarType);
          }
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

  const timer = window.setInterval(schedule, 25);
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
