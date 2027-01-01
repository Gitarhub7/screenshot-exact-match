import { lickBars, lickMeter, originalKeyOf, setLickBars, syncLickTiming } from "@/music/core/builder";
import { parseChordContent, parseLickContent, parseProgressionContent } from "@/music/core/content";
import type { ChordContent, LickContent } from "@/music/core/content";
import {
  METERS,
  chordDisplayName,
  chordSpecSymbol,
  defaultOwnBeatsForMeter,
  ownSequenceBars,
  type Meter,
  type ProgressionContent,
} from "@/music/core/progression";
import {
  type Key,
  type Mode,
  type Naming,
  formatKey,
  keyFromPc,
  keyId,
  notePc,
  transpose,
} from "@/music/core/theory";
import { pdfFromLines, svgFromLines, tabTextLines } from "@/music/core/builder-export";
import { guitarAudioEvents, type AudioEvent } from "@/music/audio/schedule";
import { realizeLick, realizeProgression } from "@/music/guitar/realize";
import { MELODY_REPEAT_MAX } from "@/music/core/builder";

export const SONG_SECTION_NAMES = [
  "Intro",
  "Verse",
  "Pre-Chorus",
  "Chorus",
  "Bridge",
  "Outro",
] as const;

export const SONG_DYNAMICS = [
  "leise",
  "laut",
  "Arpeggio",
  "nur Bassnoten",
  "letzter Takt Fill",
] as const;

export const SONG_TRACK_KINDS = ["folge", "riff", "lick", "solo", "akkord"] as const;
export type SongTrackKind = (typeof SONG_TRACK_KINDS)[number];

export interface SongTrack {
  id: string;
  kind: SongTrackKind;
  title: string;
  repeats: number;
  sourceId?: string;
  lick?: LickContent;
  chord?: ChordContent;
  sequence?: ProgressionContent;
  sequenceKeyId?: string;
}

export interface SongSection {
  id: string;
  name: string;
  repeats: number;
  note: string;
  strumming: string;
  dynamics: string;
  tracks: SongTrack[];
}

export interface SongContent {
  tonicPc: number;
  mode: Mode;
  bpm: number;
  meter: Meter;
  sections: SongSection[];
}

export interface SongDraft {
  title: string;
  content: SongContent;
}

export function songKey(content: SongContent): Key {
  return keyFromPc(content.tonicPc, content.mode);
}

export function emptySongSection(name = "Intro"): SongSection {
  return {
    id: crypto.randomUUID(),
    name,
    repeats: 1,
    note: "",
    strumming: "",
    dynamics: "",
    tracks: [],
  };
}

export function emptySongContent(): SongContent {
  return {
    tonicPc: 9,
    mode: "minor",
    bpm: 80,
    meter: "4/4",
    sections: [emptySongSection("Intro")],
  };
}

export function emptySongDraft(): SongDraft {
  return { title: "Eigener Song", content: emptySongContent() };
}

export function isSongTrackKind(value: unknown): value is SongTrackKind {
  return typeof value === "string" && (SONG_TRACK_KINDS as readonly string[]).includes(value);
}

export function clampRepeats(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MELODY_REPEAT_MAX, Math.max(1, Math.round(value)));
}

export function validSongTrack(track: SongTrack): boolean {
  if (track.kind === "akkord") return Boolean(track.chord);
  if (track.kind === "folge") return Boolean(track.sequence && track.sequence.chords.length >= 2);
  return Boolean(track.lick);
}

export function songHasPlayableTrack(content: SongContent): boolean {
  return content.sections.some((section) => section.tracks.some(validSongTrack));
}

export function compactSongContent(content: SongContent): SongContent {
  return {
    ...content,
    sections: content.sections.map((section) => ({
      ...section,
      tracks: section.tracks.filter(validSongTrack),
    })),
  };
}

function melodyForSong(lick: LickContent, meter: Meter): LickContent {
  const synced = syncLickTiming({ ...lick, meter: lickMeter(lick) });
  if (lickMeter(synced) === meter) return synced;
  const beats = Math.max(synced.beats, lickBars(synced) * METERS[lickMeter(synced)].beatsPerBar);
  const bars = Math.max(1, Math.ceil(beats / METERS[meter].beatsPerBar - 1e-9));
  return setLickBars({ ...synced, meter, beats }, bars);
}

export function trackBars(track: SongTrack, meter: Meter): number {
  if (track.kind === "akkord") return 1;
  if (track.kind === "folge" && track.sequence) {
    return ownSequenceBars({ ...track.sequence, meter }, meter);
  }
  if (track.lick) return lickBars(melodyForSong(track.lick, meter));
  return 1;
}

export function trackSpanBars(track: SongTrack, meter: Meter): number {
  return trackBars(track, meter) * clampRepeats(track.repeats);
}

export function sectionBars(section: SongSection, meter: Meter): number {
  const spans = section.tracks.filter(validSongTrack).map((track) => trackSpanBars(track, meter));
  return Math.max(1, ...spans, 1);
}

export function songBars(content: SongContent): number {
  return content.sections.reduce(
    (sum, section) => sum + sectionBars(section, content.meter) * clampRepeats(section.repeats),
    0,
  );
}

/** Song key is the playback and export key; snapshots keep their written grips and labels. */
export function transposeSong(content: SongContent, nextKey: Key): SongContent {
  return {
    ...content,
    tonicPc: notePc(nextKey.tonic),
    mode: nextKey.mode,
  };
}

function chordAsProgression(chord: ChordContent, meter: Meter): ProgressionContent {
  const spec = {
    root: chord.root,
    quality: chord.quality,
    beats: defaultOwnBeatsForMeter(meter),
    frets: [...chord.frets],
    ...(chord.position !== undefined ? { position: chord.position } : {}),
    ...(chord.typeLabel !== undefined ? { typeLabel: chord.typeLabel } : {}),
  };
  return {
    mode: chord.mode,
    own: true,
    originalKey: chord.originalKey ?? keyId(originalKeyOf(chord)),
    meter,
    chords: [spec],
  };
}

export function realizeSongTrack(
  track: SongTrack,
  song: SongContent,
  setup: { maxFret: number; position: number },
) {
  const key = songKey(song);
  if (track.lick) {
    return realizeLick(melodyForSong(track.lick, song.meter), key, setup);
  }
  if (track.sequence) {
    return realizeProgression({ ...track.sequence, meter: song.meter }, key, {
      variant: "basis",
      meter: song.meter,
      barsPerChord: 1,
      maxFret: setup.maxFret,
      position: setup.position,
    });
  }
  if (track.chord) {
    return realizeProgression(chordAsProgression(track.chord, song.meter), key, {
      variant: "basis",
      meter: song.meter,
      barsPerChord: 1,
      maxFret: setup.maxFret,
      position: setup.position,
    });
  }
  return null;
}

export function songAudioEvents(
  song: SongContent,
  setup: { maxFret: number; position: number },
): { events: AudioEvent[]; totalBeats: number } {
  const events: AudioEvent[] = [];
  const beatsPerBar = METERS[song.meter].beatsPerBar;
  let cursor = 0;
  for (const section of song.sections) {
    const lengthBars = sectionBars(section, song.meter);
    const sectionBeats = lengthBars * beatsPerBar;
    for (let sectionRepeat = 0; sectionRepeat < clampRepeats(section.repeats); sectionRepeat++) {
      for (const track of section.tracks.filter(validSongTrack)) {
        const piece = realizeSongTrack(track, song, setup);
        if (!piece) continue;
        const trackEvents = guitarAudioEvents(piece);
        const span = piece.totalBeats;
        for (let trackRepeat = 0; trackRepeat < clampRepeats(track.repeats); trackRepeat++) {
          const offset = cursor + trackRepeat * span;
          for (const event of trackEvents) {
            events.push({ ...event, time: event.time + offset });
          }
        }
      }
      cursor += sectionBeats;
    }
  }
  return { events, totalBeats: Math.max(cursor, beatsPerBar) };
}

function trackKindLabel(kind: SongTrackKind): string {
  if (kind === "folge") return "Akkordfolge";
  if (kind === "riff") return "Riff";
  if (kind === "solo") return "Solo";
  if (kind === "akkord") return "Akkord";
  return "Lick";
}

export function songExportLines(
  title: string,
  song: SongContent,
  naming: Naming,
  setup: { maxFret: number; position: number } = { maxFret: 15, position: 5 },
): string[] {
  const key = songKey(song);
  const lines = [
    title.trim() || "Eigener Song",
    `Tonart: ${formatKey(key, naming)}`,
    `BPM: ${song.bpm}`,
    `Taktart: ${song.meter}`,
    "",
  ];
  for (const section of song.sections) {
    lines.push(`${section.name || "Abschnitt"} · ${clampRepeats(section.repeats)}×`);
    if (section.strumming.trim()) lines.push(`Strumming: ${section.strumming.trim()}`);
    if (section.dynamics.trim()) lines.push(`Dynamik: ${section.dynamics.trim()}`);
    if (section.note.trim()) lines.push(`Notiz: ${section.note.trim()}`);
    for (const track of section.tracks.filter(validSongTrack)) {
      lines.push(
        `${trackKindLabel(track.kind)} · ${track.title || "Ohne Titel"} · ${trackBars(track, song.meter)} Takte · ${clampRepeats(track.repeats)}×`,
      );
      const piece = realizeSongTrack(track, song, setup);
      if (track.kind === "folge" && track.sequence) {
        lines.push(
          track.sequence.chords
            .map((chord) => chordSpecSymbol(key, chord, naming))
            .join(" – "),
        );
      }
      if (track.kind === "akkord" && track.chord) {
        const written = originalKeyOf(track.chord);
        const delta = notePc(key.tonic) - notePc(written.tonic);
        const root = transpose(written.tonic, track.chord.root);
        const shifted = keyFromPc(notePc(root) + delta, key.mode);
        lines.push(chordDisplayName(shifted.tonic, track.chord.quality, naming, track.chord.typeLabel));
      }
      if (piece) lines.push(...tabTextLines(piece, naming));
    }
    lines.push("");
  }
  return lines;
}

export function songExportText(
  title: string,
  song: SongContent,
  naming: Naming,
  setup?: { maxFret: number; position: number },
): string {
  return songExportLines(title, song, naming, setup).join("\n");
}

export function songExportPdf(
  title: string,
  song: SongContent,
  naming: Naming,
  setup?: { maxFret: number; position: number },
): string {
  return pdfFromLines(songExportLines(title, song, naming, setup));
}

export function songExportSvg(
  title: string,
  song: SongContent,
  naming: Naming,
  setup?: { maxFret: number; position: number },
): string {
  return svgFromLines(title.trim() || "Eigener Song", songExportLines(title, song, naming, setup));
}

function parseRepeats(value: unknown): number {
  return typeof value === "number" ? clampRepeats(value) : 1;
}

function parseTrack(value: unknown): SongTrack | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record["id"] !== "string" || !isSongTrackKind(record["kind"])) return null;
  const track: SongTrack = {
    id: record["id"],
    kind: record["kind"],
    title: typeof record["title"] === "string" ? record["title"] : "",
    repeats: parseRepeats(record["repeats"]),
  };
  if (typeof record["sourceId"] === "string") track.sourceId = record["sourceId"];
  const lick = parseLickContent(record["lick"]);
  const chord = parseChordContent(record["chord"]);
  const sequence = parseProgressionContent(record["sequence"]);
  if (lick) track.lick = lick;
  if (chord) track.chord = chord;
  if (sequence) track.sequence = sequence;
  if (typeof record["sequenceKeyId"] === "string") track.sequenceKeyId = record["sequenceKeyId"];
  return track;
}

function parseSection(value: unknown): SongSection | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record["id"] !== "string") return null;
  const tracks = Array.isArray(record["tracks"])
    ? record["tracks"].flatMap((entry) => {
        const track = parseTrack(entry);
        return track ? [track] : [];
      })
    : [];
  return {
    id: record["id"],
    name: typeof record["name"] === "string" ? record["name"] : "Abschnitt",
    repeats: parseRepeats(record["repeats"]),
    note: typeof record["note"] === "string" ? record["note"] : "",
    strumming: typeof record["strumming"] === "string" ? record["strumming"] : "",
    dynamics: typeof record["dynamics"] === "string" ? record["dynamics"] : "",
    tracks,
  };
}

export function parseSongContent(value: unknown): SongContent | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const mode: Mode = record["mode"] === "major" ? "major" : record["mode"] === "minor" ? "minor" : "minor";
  if (record["mode"] !== "major" && record["mode"] !== "minor") return null;
  const meter: Meter = record["meter"] === "6/8" ? "6/8" : "4/4";
  const tonicPc =
    typeof record["tonicPc"] === "number" && Number.isInteger(record["tonicPc"])
      ? Math.min(11, Math.max(0, record["tonicPc"]))
      : 9;
  const bpm =
    typeof record["bpm"] === "number" && Number.isFinite(record["bpm"])
      ? Math.min(240, Math.max(40, Math.round(record["bpm"])))
      : 80;
  const sections = Array.isArray(record["sections"])
    ? record["sections"].flatMap((entry) => {
        const section = parseSection(entry);
        return section ? [section] : [];
      })
    : [];
  return {
    tonicPc,
    mode,
    bpm,
    meter,
    sections: sections.length > 0 ? sections : [emptySongSection("Intro")],
  };
}

export function parseSongDraft(value: unknown, fallback: SongDraft): SongDraft {
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const content = parseSongContent(record["content"]);
  if (!content) return fallback;
  return {
    title: typeof record["title"] === "string" ? record["title"] : fallback.title,
    content,
  };
}

export function snapshotTrackFromLibrary(options: {
  kind: SongTrackKind;
  title: string;
  sourceId?: string;
  lick?: LickContent;
  chord?: ChordContent;
  sequence?: ProgressionContent;
  sequenceKeyId?: string;
  repeats?: number;
}): SongTrack {
  const track: SongTrack = {
    id: crypto.randomUUID(),
    kind: options.kind,
    title: options.title,
    repeats: clampRepeats(options.repeats ?? 1),
  };
  if (options.sourceId) track.sourceId = options.sourceId;
  if (options.lick) track.lick = structuredClone(options.lick);
  if (options.chord) track.chord = structuredClone(options.chord);
  if (options.sequence) track.sequence = structuredClone(options.sequence);
  if (options.sequenceKeyId) track.sequenceKeyId = options.sequenceKeyId;
  return track;
}

export function cloneSection(section: SongSection): SongSection {
  return {
    ...section,
    id: crypto.randomUUID(),
    tracks: section.tracks.map((track) => ({
      ...track,
      id: crypto.randomUUID(),
      ...(track.lick ? { lick: structuredClone(track.lick) } : {}),
      ...(track.chord ? { chord: structuredClone(track.chord) } : {}),
      ...(track.sequence ? { sequence: structuredClone(track.sequence) } : {}),
    })),
  };
}

export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= items.length) return items;
  const next = [...items];
  const current = next[index];
  const swap = next[nextIndex];
  if (current === undefined || swap === undefined) return items;
  next[index] = swap;
  next[nextIndex] = current;
  return next;
}
