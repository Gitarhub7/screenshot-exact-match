import {
  parseChordContent,
  parseLickContent,
  parseProgressionContent,
} from "@/music/core/content";
import type { ChordContent, LickContent } from "@/music/core/content";
import { clampBpm, type ProgressionContent } from "@/music/core/progression";

export type CompositionKind = "lick" | "solo" | "akkord";

export const COMPOSITION_KINDS = ["lick", "solo", "akkord"] as const;

export interface LinkedProgression {
  title: string;
  keyId: string;
  content: ProgressionContent;
  savedId?: string;
}

export interface SavedComposition {
  id: string;
  kind: CompositionKind;
  title: string;
  lick?: LickContent;
  chord?: ChordContent;
  progression?: LinkedProgression;
  createdAt: string;
  updatedAt: string;
}

export interface MelodyDraft {
  title: string;
  content: LickContent;
}

export interface OwnSequenceDraft {
  title: string;
  keyId: string;
  content: ProgressionContent;
  barsPerChord: 1 | 2;
  bpm: number;
  savedId?: string;
}

export interface ChordDraft {
  title: string;
  content: ChordContent;
  sequence?: OwnSequenceDraft;
}

export interface CompositionDrafts {
  lick: MelodyDraft;
  solo: MelodyDraft;
  akkord: ChordDraft;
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
  return value === "lick" || value === "solo" || value === "akkord";
}

function parseLinkedProgression(value: unknown): LinkedProgression | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const content = parseProgressionContent(record["content"]);
  if (typeof record["title"] !== "string" || typeof record["keyId"] !== "string" || !content) {
    return undefined;
  }
  const linked: LinkedProgression = {
    title: record["title"],
    keyId: record["keyId"],
    content,
  };
  if (typeof record["savedId"] === "string" && record["savedId"].trim()) {
    linked.savedId = record["savedId"].trim();
  }
  return linked;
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
  if (record["kind"] === "akkord" ? !chord : !lick) return null;
  const saved: SavedComposition = {
    id: record["id"],
    kind: record["kind"],
    title: record["title"],
    createdAt: record["createdAt"],
    updatedAt: record["updatedAt"],
  };
  if (lick) saved.lick = lick;
  if (chord) saved.chord = chord;
  const progression = parseLinkedProgression(record["progression"]);
  if (progression) saved.progression = progression;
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
  if (item.progression) saved.progression = item.progression;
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
  if (kind === "akkord") return "Eigener Akkord";
  return "Eigenes Lick";
}

function parseMelodyDraft(value: unknown, fallback: MelodyDraft): MelodyDraft {
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const content = parseLickContent(record["content"]);
  if (!content) return fallback;
  return {
    title: typeof record["title"] === "string" ? record["title"] : fallback.title,
    content,
  };
}

function parseOwnSequence(value: unknown): OwnSequenceDraft | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const content = parseProgressionContent(record["content"]);
  if (typeof record["title"] !== "string" || typeof record["keyId"] !== "string" || !content) {
    return undefined;
  }
  const sequence: OwnSequenceDraft = {
    title: record["title"],
    keyId: record["keyId"],
    content,
    barsPerChord: record["barsPerChord"] === 2 ? 2 : 1,
    bpm: clampBpm(typeof record["bpm"] === "number" ? record["bpm"] : 90),
  };
  if (typeof record["savedId"] === "string" && record["savedId"].trim()) {
    sequence.savedId = record["savedId"].trim();
  }
  return sequence;
}

function parseChordDraft(value: unknown, fallback: ChordDraft): ChordDraft {
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const content = parseChordContent(record["content"]);
  if (!content) return fallback;
  const draft: ChordDraft = {
    title: typeof record["title"] === "string" ? record["title"] : fallback.title,
    content,
  };
  const sequence = parseOwnSequence(record["sequence"]);
  if (sequence) draft.sequence = sequence;
  return draft;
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
      solo: parseMelodyDraft(parsed["solo"], fallback.solo),
      akkord: parseChordDraft(parsed["akkord"], fallback.akkord),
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
