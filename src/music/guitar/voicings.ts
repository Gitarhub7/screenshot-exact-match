/**
 * Rule-based chord voicing search. A voicing must be playable:
 * inside the maximum fret, within a four-fret span, with at most four
 * fingers, the right bass note and all essential chord tones.
 */
import {
  type ChordQuality,
  type IntervalName,
  type Note,
  chordFormula,
  interval,
  mod,
  notePc,
} from "../core/theory";
import { STRING_COUNT, pcAt, pitchAt } from "./fretboard";

export interface Voicing {
  /** Fret per string, low E first. null = string is not played. */
  frets: (number | null)[];
  /** Lowest fretted fret (0 when only open strings). */
  lowFret: number;
  highFret: number;
  hasOpen: boolean;
  fingers: number;
  /** Barre fret with the first and last string it covers. */
  barre: { fret: number; from: number; to: number } | null;
  bassPc: number;
  topMidi: number;
  strings: number;
}

export interface VoicingRules {
  maxFret: number;
  /** Strings that may be used (indices 0..5). */
  strings: number[];
  minStrings: number;
  allowInversion: boolean;
}

const FRET_SPAN = 3;
const cache = new Map<string, Voicing[]>();

function requiredTones(quality: ChordQuality): IntervalName[] {
  const formula = chordFormula(quality);
  if (formula.length <= 3) return [...formula];
  return formula.filter((name) => name !== "5");
}

export function voicingFromFrets(frets: (number | null)[]): Voicing | null {
  return describe(frets);
}

function describe(frets: (number | null)[]): Voicing | null {
  const sounding: number[] = [];
  frets.forEach((fret, string) => {
    if (fret !== null) sounding.push(string);
  });
  const first = sounding[0];
  const last = sounding[sounding.length - 1];
  if (first === undefined || last === undefined) return null;
  const fretted = sounding.filter((string) => (frets[string] ?? 0) > 0);
  const frettedFrets = fretted.map((string) => frets[string] ?? 0);
  const lowFret = frettedFrets.length ? Math.min(...frettedFrets) : 0;
  const highFret = frettedFrets.length ? Math.max(...frettedFrets) : 0;
  const hasOpen = sounding.some((string) => frets[string] === 0);

  let fingers = fretted.length;
  let barre: Voicing["barre"] = null;
  const atLow = fretted.filter((string) => frets[string] === lowFret);
  const barreFrom = atLow[0];
  const barreTo = atLow[atLow.length - 1];
  if (atLow.length >= 2 && barreFrom !== undefined && barreTo !== undefined) {
    let openUnderBarre = false;
    for (let string = barreFrom; string <= barreTo; string++) {
      if (frets[string] === 0) openUnderBarre = true;
    }
    if (!openUnderBarre) {
      barre = { fret: lowFret, from: barreFrom, to: barreTo };
      fingers = 1 + fretted.length - atLow.length;
    }
  }
  return {
    frets,
    lowFret,
    highFret,
    hasOpen,
    fingers,
    barre,
    bassPc: pcAt(first, frets[first] ?? 0),
    topMidi: pitchAt(last, frets[last] ?? 0),
    strings: sounding.length,
  };
}

/** All playable voicings of a chord under the given rules. */
export function findVoicings(root: Note, quality: ChordQuality, rules: VoicingRules): Voicing[] {
  const rootPc = notePc(root);
  const cacheKey = [rootPc, quality, rules.maxFret, rules.strings.join(""), rules.minStrings, rules.allowInversion].join("|");
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const tonePcs = chordFormula(quality).map((name) => mod(rootPc + interval(name).semitones, 12));
  const required = requiredTones(quality).map((name) => mod(rootPc + interval(name).semitones, 12));
  const seen = new Set<string>();
  const result: Voicing[] = [];

  for (let low = 1; low + FRET_SPAN <= Math.max(rules.maxFret, FRET_SPAN + 1); low++) {
    const high = Math.min(low + FRET_SPAN, rules.maxFret);
    const allowOpen = low <= 2;
    const options: (number | null)[][] = [];
    for (let string = 0; string < STRING_COUNT; string++) {
      const stringOptions: (number | null)[] = [null];
      if (rules.strings.includes(string)) {
        if (allowOpen && tonePcs.includes(pcAt(string, 0))) stringOptions.push(0);
        for (let fret = low; fret <= high; fret++) {
          if (tonePcs.includes(pcAt(string, fret))) stringOptions.push(fret);
        }
      }
      options.push(stringOptions);
    }

    const frets: (number | null)[] = [];
    // state: 0 = nothing sounding yet, 1 = sounding, 2 = muted again (no more notes allowed)
    const walk = (string: number, state: number) => {
      if (string === STRING_COUNT) {
        const key = frets.map((f) => (f === null ? "x" : f)).join(",");
        if (seen.has(key)) return;
        const voicing = describe([...frets]);
        if (!voicing) return;
        if (voicing.strings < rules.minStrings) return;
        if (voicing.fingers > 4) return;
        if (voicing.highFret > rules.maxFret) return;
        if (voicing.highFret - voicing.lowFret > FRET_SPAN) return;
        if (!rules.allowInversion && voicing.bassPc !== rootPc) return;
        const pcs = new Set<number>();
        voicing.frets.forEach((fret, s) => {
          if (fret !== null) pcs.add(pcAt(s, fret));
        });
        if (!required.every((pc) => pcs.has(pc))) return;
        seen.add(key);
        result.push(voicing);
        return;
      }
      for (const option of options[string] ?? [null]) {
        if (option === null) {
          frets.push(null);
          walk(string + 1, state === 1 ? 2 : state);
          frets.pop();
        } else if (state !== 2) {
          frets.push(option);
          walk(string + 1, 1);
          frets.pop();
        }
      }
    };
    walk(0, 0);
  }

  cache.set(cacheKey, result);
  return result;
}

export interface VoicingPreference {
  /** Preferred hand position (0 = open position). */
  position: number;
  /** Previous chord's voicing, for smooth voice leading. */
  previous?: Voicing | null;
  /** Reward for each sounding string (full strummed chords vs. compact voicings). */
  fullness: number;
}

function cost(voicing: Voicing, rootPc: number, preference: VoicingPreference): number {
  const anchor = voicing.hasOpen ? 0 : voicing.lowFret;
  let total = 3 * Math.abs(anchor - preference.position);
  total += 0.5 * (voicing.highFret - anchor);
  total -= preference.fullness * voicing.strings;
  total += 0.3 * voicing.fingers;
  if (voicing.barre && preference.position === 0) total += 0.6;
  if (voicing.bassPc !== rootPc) total += 2;
  if (preference.previous) {
    total += 0.5 * Math.abs(voicing.topMidi - preference.previous.topMidi);
    total += 0.3 * Math.abs(voicing.lowFret - preference.previous.lowFret);
  }
  return total;
}

export function chooseVoicing(
  candidates: Voicing[],
  root: Note,
  preference: VoicingPreference,
): Voicing | null {
  const rootPc = notePc(root);
  let best: Voicing | null = null;
  let bestCost = Infinity;
  for (const candidate of candidates) {
    const value = cost(candidate, rootPc, preference);
    if (value < bestCost - 1e-9) {
      best = candidate;
      bestCost = value;
    }
  }
  return best;
}

const ALL_STRINGS = [0, 1, 2, 3, 4, 5];
const TOP_STRINGS = [2, 3, 4, 5];

export type VoicingStyle = "full" | "compact";

/**
 * Picks the best playable voicing; relaxes the rules step by step
 * instead of ever returning something unplayable.
 */
export function voicingFor(
  root: Note,
  quality: ChordQuality,
  options: { maxFret: number; position: number; style: VoicingStyle; previous?: Voicing | null },
): { voicing: Voicing; quality: ChordQuality } {
  const formula = chordFormula(quality) as readonly IntervalName[];
  const plain: ChordQuality = formula.includes("b3") ? (formula.includes("b5") ? "dim" : "m") : "maj";
  const preference: VoicingPreference = {
    position: options.position,
    previous: options.previous ?? null,
    fullness: options.style === "full" ? 1 : 0.4,
  };
  const attempts: { quality: ChordQuality; rules: VoicingRules }[] = [];
  const twoTone = formula.length <= 2;
  const fallback = twoTone ? quality : plain;
  for (const q of quality === fallback ? [quality] : [quality, fallback]) {
    const minFull = twoTone ? 2 : 4;
    const minOk = twoTone ? 2 : 3;
    if (options.style === "compact") {
      attempts.push({
        quality: q,
        rules: { maxFret: options.maxFret, strings: TOP_STRINGS, minStrings: minOk, allowInversion: true },
      });
    }
    attempts.push(
      { quality: q, rules: { maxFret: options.maxFret, strings: ALL_STRINGS, minStrings: minFull, allowInversion: false } },
      { quality: q, rules: { maxFret: options.maxFret, strings: ALL_STRINGS, minStrings: minOk, allowInversion: false } },
      { quality: q, rules: { maxFret: options.maxFret, strings: ALL_STRINGS, minStrings: minOk, allowInversion: true } },
    );
  }
  for (const attempt of attempts) {
    const best = chooseVoicing(findVoicings(root, attempt.quality, attempt.rules), root, preference);
    if (best) return { voicing: best, quality: attempt.quality };
  }
  throw new Error("No playable voicing found");
}

/** Several distinct voicings across the neck, for the chord library. */
export function voicingsAcrossNeck(
  root: Note,
  quality: ChordQuality,
  maxFret: number,
  positions: number[],
): Voicing[] {
  const result: Voicing[] = [];
  const seen = new Set<string>();
  for (const position of positions) {
    try {
      const { voicing, quality: used } = voicingFor(root, quality, { maxFret, position, style: "full" });
      const key = voicing.frets.join(",");
      if (used === quality && !seen.has(key)) {
        seen.add(key);
        result.push(voicing);
      }
    } catch {
      // no voicing near this position
    }
  }
  return result;
}
