/** Map a scan result onto lick, solo or chord builder content. */
import { emptyChordContent, emptyLickContent } from "@/music/core/builder";
import type { ChordContent, LickContent, LickEvent } from "@/music/core/content";
import { METERS, type Meter } from "@/music/core/progression";
import {
  CHORD_QUALITY_IDS,
  SCALES,
  SCALE_IDS,
  type ChordQuality,
  type IntervalName,
  type Key,
  type ScaleId,
  chordFormula,
  interval,
  intervalFromSemitones,
  keyFromPc,
  keyId,
  mod,
  notePc,
  parseChordSymbol,
  parseKeyId,
} from "@/music/core/theory";
import { pcAt, pitchAt } from "@/music/guitar/fretboard";
import type { ScanResult } from "./types";
import { addUncertainty } from "./types";

function scaleContains(scale: ScaleId, keyPc: number, pcs: number[]): boolean {
  const allowed = new Set(
    SCALES[scale].formula.map((name) => mod(keyPc + interval(name).semitones, 12)),
  );
  return pcs.every((pc) => allowed.has(pc));
}

export function inferScaleAndKey(notes: { string: number; fret: number }[]): {
  keyId: string;
  scale: ScaleId;
  mode: "major" | "minor";
  uncertain: boolean;
} {
  const pcs = notes.map((note) => pcAt(note.string, note.fret));
  const last = notes.at(-1);
  const tonicGuess = last ? pcAt(last.string, last.fret) : 9;
  const candidates: { keyPc: number; scale: ScaleId; score: number }[] = [];
  for (const scale of SCALE_IDS) {
    for (let keyPc = 0; keyPc < 12; keyPc++) {
      if (!scaleContains(scale, keyPc, pcs)) continue;
      const family = SCALES[scale].family;
      let score = 10 - SCALES[scale].formula.length;
      if (keyPc === tonicGuess) score += 4;
      if (scale === "minorPentatonic" || scale === "major") score += 2;
      if (family === "minor" && keyPc === 9) score += 1;
      candidates.push({ keyPc, scale, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (!best) {
    return { keyId: "Am", scale: "naturalMinor", mode: "minor", uncertain: true };
  }
  const mode = SCALES[best.scale].family;
  return {
    keyId: keyId(keyFromPc(best.keyPc, mode)),
    scale: best.scale,
    mode,
    uncertain: candidates.length > 1,
  };
}

function identifyChord(frets: (number | null)[]): {
  rootPc: number;
  quality: ChordQuality;
  uncertain: boolean;
} {
  const pcs = frets
    .map((fret, string) => (fret === null ? null : pcAt(string, fret)))
    .filter((pc): pc is number => pc !== null);
  const bass = frets.findIndex((fret) => fret !== null);
  const bassPc = bass >= 0 && frets[bass] !== null ? pcAt(bass, frets[bass]!) : 0;
  let best: { rootPc: number; quality: ChordQuality; missing: number; extra: number } | null = null;
  for (const quality of CHORD_QUALITY_IDS) {
    for (let rootPc = 0; rootPc < 12; rootPc++) {
      const chordPcs = chordFormula(quality).map((name) =>
        mod(rootPc + interval(name).semitones, 12),
      );
      const missing = chordPcs.filter((pc) => !pcs.includes(pc)).length;
      const extra = pcs.filter((pc) => !chordPcs.includes(pc)).length;
      if (extra > 0) continue;
      if (
        !best ||
        missing < best.missing ||
        (missing === best.missing && rootPc === bassPc && best.rootPc !== bassPc)
      ) {
        best = { rootPc, quality, missing, extra };
      }
    }
  }
  if (!best) return { rootPc: bassPc, quality: "maj", uncertain: true };
  return {
    rootPc: best.rootPc,
    quality: best.quality,
    uncertain: best.missing > 0 || best.rootPc !== bassPc,
  };
}

export function lickFromScan(
  scan: ScanResult,
  type: "lick" | "solo",
): {
  content: LickContent;
  scan: ScanResult;
} {
  const inferred = inferScaleAndKey(scan.notes);
  const key = parseKeyId(scan.keyId) ?? parseKeyId(inferred.keyId) ?? keyFromPc(9, "minor");
  const meter: Meter = scan.meter ?? "4/4";
  const bars = scan.bars && scan.bars > 0 ? scan.bars : type === "solo" ? 4 : 1;
  const beatsPerBar = METERS[meter].beatsPerBar;
  let start = 0;
  const events: LickEvent[] = scan.notes.map((note) => {
    const duration = note.duration && note.duration > 0 ? note.duration : 0.5;
    const midi = pitchAt(note.string, note.fret);
    const semitones = midi - (48 + notePc(key.tonic));
    const event: LickEvent = {
      start,
      duration,
      degree: degreeFromMidi(midi, key),
      octave: Math.floor(semitones / 12),
      string: note.string,
      fret: note.fret,
    };
    if (note.articulation) event.articulation = note.articulation;
    if (note.bendSemitones !== undefined) event.bendSemitones = note.bendSemitones;
    start += duration;
    return event;
  });
  if (events.length > 0) {
    const last = events[events.length - 1]!;
    last.target = true;
  }
  const content: LickContent = {
    ...emptyLickContent(type),
    mode: key.mode,
    scale: inferred.scale,
    originalKey: keyId(key),
    meter,
    bars,
    beats: Math.max(bars * beatsPerBar, start),
    events: events.length > 0 ? events : emptyLickContent(type).events,
    techniques: [
      ...new Set(
        scan.notes.map((note) => note.articulation).filter((value) => value !== undefined),
      ),
    ],
  };
  let next = scan;
  if (!scan.keyId) {
    next = addUncertainty(next, "key", "Die Tonart wurde geschätzt und muss geprüft werden.");
  }
  if (inferred.uncertain) {
    next = addUncertainty(next, "scale", "Mehrere Tonleitern passen zu den gelesenen Tönen.");
  }
  return { content, scan: next };
}

function degreeFromMidi(midi: number, key: Key): IntervalName {
  return intervalFromSemitones(mod(midi - notePc(key.tonic), 12));
}

export function chordFromScan(scan: ScanResult): { content: ChordContent; scan: ScanResult } {
  const frets = scan.chordFrets ?? [null, null, null, null, null, null];
  const named = scan.chordName ? parseChordSymbol(scan.chordName) : null;
  const identified = identifyChord(frets);
  const rootPc = named ? notePc(named.root) : identified.rootPc;
  const quality = named?.quality ?? identified.quality;
  const key = keyFromPc(
    rootPc,
    quality === "m" || quality === "m7" || quality === "m6" ? "minor" : "major",
  );
  const sounded = frets.filter((fret) => fret !== null && fret > 0) as number[];
  const content: ChordContent = {
    ...emptyChordContent(),
    mode: key.mode,
    quality,
    root: "1",
    originalKey: keyId(key),
    frets,
    position: sounded.length > 0 ? Math.min(...sounded) : 0,
  };
  let next = scan;
  if (!named) {
    next = addUncertainty(
      next,
      "chordName",
      "Akkordname und Tonart wurden aus dem Griff geschätzt.",
    );
  }
  if (identified.uncertain) {
    next = addUncertainty(next, "quality", "Der Akkordtyp ist nicht eindeutig.");
  }
  return { content, scan: next };
}
