import { parseChordContent, parseLickContent, parseProgressionContent } from "@/music/core/content";
import type { ChordContent, LickContent } from "@/music/core/content";
import {
  emptyOwnDraft,
  normalizeOwnChord,
  type OwnSequenceDraft,
  type OwnSlot,
} from "@/lib/own-progression";
import {
  clampRepeats,
  emptySongDraft,
  parseSongContent,
  parseSongDraft,
  type SongContent,
  type SongDraft,
} from "@/lib/song";
import { METER_IDS, type Meter } from "@/music/core/progression";
import type { Mode } from "@/music/core/theory";

export type CompositionKind = "lick" | "riff" | "solo" | "akkord" | "folge" | "song";

export const COMPOSITION_KINDS = ["lick", "riff", "solo", "akkord", "folge", "song"] as const;

export interface SavedComposition {
  id: string;
  kind: CompositionKind;
  title: string;
  lick?: LickContent;
  chord?: ChordContent;
  song?: SongContent;
  repeats?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MelodyDraft {
  title: string;
  content: LickContent;
  repeats?: number;
}

export interface ChordDraft {
  title: string;
  content: ChordContent;
}

export interface SequenceDraft {
  title: string;
  draft: OwnSequenceDraft;
}

export interface CompositionDrafts {
  lick: MelodyDraft;
  riff: MelodyDraft;
  solo: MelodyDraft;
  akkord: ChordDraft;
  folge: SequenceDraft;
  song: SongDraft;
}

const LIBRARY_KEY = "gitarhub.savedCompositions";
const DRAFT_KEY = "gitarhub.compositionDrafts";

export function compositionOwnerId(userId: string | undefined): string {
  return userId ?? "guest";
}

function libraryKey(ownerId: string): string {
  return `${LIBRARY_KEY}.${ownerId}`;
}

function draftKey(ownerId: string): string {
  return `${DRAFT_KEY}.${ownerId}`;
}

function isKind(value: unknown): value is CompositionKind {
  return (
    value === "lick" ||
    value === "riff" ||
    value === "solo" ||
    value === "akkord" ||
    value === "folge" ||
    value === "song"
  );
}

function isMelodyKind(kind: CompositionKind): boolean {
  return kind === "lick" || kind === "riff" || kind === "solo";
}

function parseSavedComposition(entry: unknown): SavedComposition | null {
  if (!entry || typeof entry !== "object") return null;
  const record = entry as Record<string, unknown>;
  if (
    typeof record["id"] !== "string" ||
    !isKind(record["kind"]) ||
    typeof record["title"] !== "string" ||
    typeof record["createdAt"] !== "string" ||
    typeof record["updatedAt"] !== "string"
  ) {
    return null;
  }
  const lick = parseLickContent(record["lick"]);
  const chord = parseChordContent(record["chord"]);
  const song = parseSongContent(record["song"]);
  if (record["kind"] === "akkord" && !chord) return null;
  if (record["kind"] === "song" && !song) return null;
  if (isMelodyKind(record["kind"]) && !lick) return null;
  if (record["kind"] === "folge") return null;
  const saved: SavedComposition = {
    id: record["id"],
    kind: record["kind"],
    title: record["title"],
    createdAt: record["createdAt"],
    updatedAt: record["updatedAt"],
  };
  if (lick) saved.lick = lick;
  if (chord) saved.chord = chord;
  if (song) saved.song = song;
  if (typeof record["repeats"] === "number") saved.repeats = clampRepeats(record["repeats"]);
  return saved;
}

export function readSavedCompositions(ownerId: string): SavedComposition[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(libraryKey(ownerId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      const saved = parseSavedComposition(entry);
      return saved ? [saved] : [];
    });
  } catch {
    return [];
  }
}

export function writeSavedCompositions(ownerId: string, items: SavedComposition[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(libraryKey(ownerId), JSON.stringify(items));
}

export function loadSavedCompositions(userId: string | undefined): SavedComposition[] {
  const owner = compositionOwnerId(userId);
  const own = readSavedCompositions(owner);
  if (!userId) return own;
  const guest = readSavedCompositions("guest");
  if (guest.length === 0) return own;
  const seen = new Set(own.map((item) => item.id));
  const merged = [...guest.filter((item) => !seen.has(item.id)), ...own];
  writeSavedCompositions(userId, merged);
  writeSavedCompositions("guest", []);
  return merged;
}

export function saveComposition(
  ownerId: string,
  item: Omit<SavedComposition, "id" | "createdAt" | "updatedAt"> & { id?: string },
): SavedComposition {
  const now = new Date().toISOString();
  const existing = readSavedCompositions(ownerId);
  const current = item.id ? existing.find((entry) => entry.id === item.id) : undefined;
  const saved: SavedComposition = {
    id: current?.id ?? crypto.randomUUID(),
    kind: item.kind,
    title: item.title.trim() || defaultCompositionTitle(item.kind),
    createdAt: current?.createdAt ?? now,
    updatedAt: now,
  };
  if (item.lick) saved.lick = item.lick;
  if (item.chord) saved.chord = item.chord;
  if (item.song) saved.song = item.song;
  if (item.repeats !== undefined) saved.repeats = clampRepeats(item.repeats);
  const next = current
    ? existing.map((entry) => (entry.id === saved.id ? saved : entry))
    : [saved, ...existing];
  writeSavedCompositions(ownerId, next);
  return saved;
}

export function deleteComposition(ownerId: string, id: string): void {
  writeSavedCompositions(
    ownerId,
    readSavedCompositions(ownerId).filter((entry) => entry.id !== id),
  );
}

export function defaultCompositionTitle(kind: CompositionKind): string {
  if (kind === "solo") return "Eigenes Solo";
  if (kind === "riff") return "Eigenes Riff";
  if (kind === "akkord") return "Eigener Akkord";
  if (kind === "folge") return "Eigene Akkordfolge";
  if (kind === "song") return "Eigener Song";
  return "Eigenes Lick";
}

function parseMeter(value: unknown): Meter {
  return typeof value === "string" && (METER_IDS as string[]).includes(value) ? (value as Meter) : "4/4";
}

function parseSequenceDraft(value: unknown, fallback: SequenceDraft): SequenceDraft {
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const draftValue = record["draft"];
  if (!draftValue || typeof draftValue !== "object") return fallback;
  const draftRecord = draftValue as Record<string, unknown>;
  const mode: Mode = draftRecord["mode"] === "minor" ? "minor" : "major";
  const tonicPc =
    typeof draftRecord["tonicPc"] === "number" && Number.isInteger(draftRecord["tonicPc"])
      ? Math.min(11, Math.max(0, draftRecord["tonicPc"]))
      : 0;
  const slotsRaw = Array.isArray(draftRecord["slots"]) ? draftRecord["slots"] : [];
  const base = emptyOwnDraft(mode, tonicPc, parseMeter(draftRecord["meter"]));
  const slots: OwnSlot[] = [];
  for (const slot of slotsRaw) {
    if (!slot || typeof slot !== "object") continue;
    const chord = (slot as Record<string, unknown>)["chord"];
    if (chord === null || chord === undefined) {
      slots.push({ chord: null });
      continue;
    }
    const parsed = parseProgressionContent({ mode, chords: [chord] });
    const spec = parsed?.chords[0];
    slots.push({ chord: spec ? normalizeOwnChord(spec) : null });
  }
  return {
    title: typeof record["title"] === "string" ? record["title"] : fallback.title,
    draft: {
      ...base,
      title: typeof draftRecord["title"] === "string" ? draftRecord["title"] : base.title,
      slots: slots.length >= 2 ? slots.slice(0, 12) : fallback.draft.slots,
    },
  };
}

function parseMelodyDraft(value: unknown, fallback: MelodyDraft): MelodyDraft {
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const content = parseLickContent(record["content"]);
  if (!content) return fallback;
  const draft: MelodyDraft = {
    title: typeof record["title"] === "string" ? record["title"] : fallback.title,
    content,
  };
  if (typeof record["repeats"] === "number") draft.repeats = clampRepeats(record["repeats"]);
  else if (fallback.repeats !== undefined) draft.repeats = fallback.repeats;
  return draft;
}

function parseChordDraft(value: unknown, fallback: ChordDraft): ChordDraft {
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const content = parseChordContent(record["content"]);
  if (!content) return fallback;
  return {
    title: typeof record["title"] === "string" ? record["title"] : fallback.title,
    content,
  };
}

export function readCompositionDrafts(
  ownerId: string,
  fallback: CompositionDrafts,
): CompositionDrafts {
  if (typeof localStorage === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(draftKey(ownerId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      lick: parseMelodyDraft(parsed["lick"], fallback.lick),
      riff: parseMelodyDraft(parsed["riff"], fallback.riff),
      solo: parseMelodyDraft(parsed["solo"], fallback.solo),
      akkord: parseChordDraft(parsed["akkord"], fallback.akkord),
      folge: parseSequenceDraft(parsed["folge"], fallback.folge),
      song: parseSongDraft(parsed["song"], fallback.song ?? emptySongDraft()),
    };
  } catch {
    return fallback;
  }
}

export function writeCompositionDrafts(ownerId: string, drafts: CompositionDrafts): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(draftKey(ownerId), JSON.stringify(drafts));
}

export function compositionSearch(kind: CompositionKind, id?: string): string {
  const params = new URLSearchParams({ art: kind });
  if (id) params.set("id", id);
  return `/komposition?${params.toString()}`;
}
