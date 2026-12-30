import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeParam {
  value = 0;
  setValueAtTime() {
    return this;
  }
  exponentialRampToValueAtTime() {
    return this;
  }
  linearRampToValueAtTime() {
    return this;
  }
  setTargetAtTime() {
    return this;
  }
}

class FakeNode {
  connect(next: FakeNode) {
    return next;
  }
  disconnect() {}
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeOscillator extends FakeNode {
  type = "sine";
  frequency = new FakeParam();
  started = false;
  start() {
    this.started = true;
    startedOscillators += 1;
  }
  stop() {}
}

class FakeFilter extends FakeNode {
  type = "lowpass";
  Q = new FakeParam();
  frequency = new FakeParam();
}

class FakeBufferSource extends FakeNode {
  buffer: unknown = null;
  start() {
    startedBuffers += 1;
  }
  stop() {}
}

class FakeShaper extends FakeNode {
  curve: Float32Array | null = null;
  oversample = "none";
}

class FakeCompressor extends FakeNode {
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
}

let startedOscillators = 0;
let startedBuffers = 0;
let resumeCalls = 0;

class FakeAudioContext {
  state: AudioContextState = "suspended";
  currentTime = 0;
  sampleRate = 44100;
  destination = new FakeNode();
  createGain() {
    return new FakeGain();
  }
  createOscillator() {
    return new FakeOscillator();
  }
  createBiquadFilter() {
    return new FakeFilter();
  }
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
  createBufferSource() {
    return new FakeBufferSource();
  }
  createWaveShaper() {
    return new FakeShaper();
  }
  createDynamicsCompressor() {
    return new FakeCompressor();
  }
  async resume() {
    resumeCalls += 1;
    this.state = "running";
  }
}

beforeEach(() => {
  startedOscillators = 0;
  startedBuffers = 0;
  resumeCalls = 0;
  vi.resetModules();
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    window.setTimeout(() => callback(0), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) => window.clearTimeout(id));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("audio engine", () => {
  it("unlocks a suspended context and starts guitar events", async () => {
    const { startPlayback, unlockAudio } = await import("@/music/audio/engine");
    unlockAudio();
    expect(resumeCalls).toBeGreaterThan(0);

    const playback = await startPlayback({
      events: [{ time: 0, duration: 1, instrument: "guitar", midi: 69, string: 0 }],
      totalBeats: 4,
      bpm: 80,
      meter: "4/4",
      countInBars: 0,
      metronome: false,
      loop: false,
      guitarType: "western",
    });

    expect(startedOscillators).toBeGreaterThan(0);
    playback.stop();
  });
});
