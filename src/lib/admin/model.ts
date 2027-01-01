/** Form models, validation and list filtering for the admin area. */
import type { Json } from "@/integrations/supabase/types";
import { isValidDegree, parseFormula } from "@/lib/admin/progression-formula";
import { bundledExercises } from "@/lib/bundled-exercises";
import {
  FRETBOARD_CHORD_KINDS,
  FRETBOARD_SCALE_KINDS,
  PROGRESSION_KINDS,
  type ExerciseCategory,
  type ExerciseKind,
  type ExerciseRow,
  type ExerciseRules,
  isExerciseCategory,
  isExerciseKind,
} from "@/lib/exercise-catalog";
import { modeLabel } from "@/lib/progressions";
import {
  type ContentStatus,
  type ManagedTemplate,
  isContentStatus,
  templateSortOrder,
  templateStatus,
} from "@/lib/template-status";
import { canLinkBuilderTab } from "@/lib/builder-practice";
import { isProgressionTemplateType } from "@/music/core/content";
import { romanNumeral, type ChordSpec, type ProgressionContent } from "@/music/core/progression";
import {
  CHORD_QUALITY_IDS,
  INTERVAL_NAMES,
  SCALES,
  SCALE_IDS,
  type ChordQuality,
  type ChordToneRole,
  type IntervalName,
  type Mode,
  type ScaleId,
  interval,
} from "@/music/core/theory";
import { availablePositions } from "@/music/guitar/fretboard";

export type Errors = Record<string, string[]>;
export type JsonObject = { [key: string]: Json | undefined };

export const hasErrors = (errors: Errors): boolean => Object.keys(errors).length > 0;
export const allErrors = (errors: Errors): string[] => Object.values(errors).flat();

function collector() {
  const errors: Errors = {};
  const add = (field: string, message: string) => {
    (errors[field] ??= []).push(message);
  };
  return { errors, add };
}

function asObject(value: unknown): JsonObject | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

const isMode = (value: unknown): value is Mode => value === "major" || value === "minor";
const isInterval = (value: unknown): value is IntervalName =>
  (INTERVAL_NAMES as unknown[]).includes(value);
const isQuality = (value: unknown): value is ChordQuality =>
  (CHORD_QUALITY_IDS as unknown[]).includes(value);

/** Parses a whole number from a form field; NaN when empty or malformed. */
export function toInt(text: string): number {
  return /^-?\d+$/.test(text.trim()) ? Number(text.trim()) : NaN;
}

const validOrder = (value: number) => Number.isInteger(value) && value >= 0 && value <= 100000;
const ORDER_ERROR = "Die Reihenfolge muss eine ganze Zahl ab 0 sein.";

export function nextSortOrder(items: readonly { sortOrder: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1;
}

// ------------------------------------------------------------------ progressions

export interface ProgressionItem {
  id: string;
  title: string;
  description: string;
  level: number;
  sortOrder: number;
  status: string;
  mode: Mode | null;
  formula: string;
  raw: Json;
  /** Problems in the stored content. */
  issues: string[];
}

export interface ProgressionForm {
  /** Null while creating. */
  originalId: string | null;
  id: string;
  title: string;
  description: string;
  mode: Mode;
  formula: string;
  level: string;
  sortOrder: string;
  status: ContentStatus;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function newProgressionId(): string {
  return crypto.randomUUID();
}

export function progressionFromRow(row: ManagedTemplate): ProgressionItem {
  const issues: string[] = [];
  const content = asObject(row.content);
  const mode = isMode(content?.["mode"]) ? content["mode"] : null;
  if (!content) issues.push("Der gespeicherte Inhalt ist kein gültiges Objekt.");
  else if (!mode) issues.push(`Unbekannter Modus „${String(content["mode"] ?? "")}“.`);
  const list = content?.["chords"];
  if (content && !Array.isArray(list)) issues.push("Die Akkordliste fehlt.");
  const tokens: string[] = [];
  (Array.isArray(list) ? list : []).forEach((entry, index) => {
    const chord = asObject(entry);
    const root = chord?.["root"];
    const quality = chord?.["quality"];
    if (!isInterval(root) || !isQuality(quality)) {
      issues.push(`Akkord ${index + 1} ist ungültig: ${JSON.stringify(entry)}.`);
      tokens.push(`?[${index + 1}]`);
      return;
    }
    const spec: ChordSpec = { root, quality };
    const token = romanNumeral(spec, mode ?? "major");
    if (mode && !isValidDegree(spec, mode)) {
      issues.push(`Akkord ${index + 1}: „${token}“ ist in ${modeLabel(mode)} nicht gültig.`);
    }
    tokens.push(token);
  });
  if (Array.isArray(list) && list.length < 2) issues.push("Weniger als zwei Akkorde gespeichert.");
  if (Array.isArray(list) && list.length > 16) issues.push("Mehr als 16 Akkorde gespeichert.");
  const status = templateStatus(row);
  if (!isContentStatus(status)) issues.push(`Unbekannter Status „${status}“.`);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    level: row.difficulty,
    sortOrder: templateSortOrder(row),
    status,
    mode,
    formula: tokens.join(", "),
    raw: row.content,
    issues,
  };
}

/** Admin list of progressions. Other template types are dropped before any validation. */
export function progressionsFromRows(rows: readonly ManagedTemplate[]): ProgressionItem[] {
  return rows.filter((row) => isProgressionTemplateType(row.type)).map(progressionFromRow);
}

export function emptyProgressionForm(items: readonly ProgressionItem[]): ProgressionForm {
  return {
    originalId: null,
    id: newProgressionId(),
    title: "",
    description: "",
    mode: "major",
    formula: "",
    level: "1",
    sortOrder: String(nextSortOrder(items)),
    status: "draft",
  };
}

export function progressionForm(item: ProgressionItem): ProgressionForm {
  return {
    originalId: item.id,
    id: item.id,
    title: item.title,
    description: item.description,
    mode: item.mode ?? "major",
    formula: item.formula,
    level: String(item.level),
    sortOrder: String(item.sortOrder),
    status: isContentStatus(item.status) ? item.status : "draft",
  };
}

export function duplicateProgression(
  item: ProgressionItem,
  items: readonly ProgressionItem[],
): ProgressionForm {
  return {
    ...progressionForm(item),
    originalId: null,
    id: newProgressionId(),
    title: `${item.title} (Kopie)`,
    sortOrder: String(nextSortOrder(items)),
    status: "draft",
  };
}

export function validateProgression(
  form: ProgressionForm,
  items: readonly ProgressionItem[],
): Errors {
  const { errors, add } = collector();
  if (!form.title.trim()) add("title", "Bitte einen Titel angeben.");
  const id = form.id.trim().toLowerCase();
  if (!UUID.test(id)) add("id", "Die ID muss eine UUID sein.");
  else if (items.some((item) => item.id.toLowerCase() === id && item.id !== form.originalId)) {
    add("id", "Diese ID ist bereits vergeben.");
  }
  if (!isMode(form.mode)) add("mode", "Bitte Dur oder Moll wählen.");
  else for (const message of parseFormula(form.formula, form.mode).errors) add("formula", message);
  const level = toInt(form.level);
  if (!(level >= 1 && level <= 10)) add("level", "Das Level muss zwischen 1 und 10 liegen.");
  if (!validOrder(toInt(form.sortOrder))) add("sortOrder", ORDER_ERROR);
  if (!isContentStatus(form.status)) add("status", "Ungültiger Status.");
  return errors;
}

export function progressionContent(form: ProgressionForm): ProgressionContent | null {
  const result = parseFormula(form.formula, form.mode);
  return result.errors.length > 0 ? null : { mode: form.mode, chords: result.chords };
}

// ------------------------------------------------------------------ exercises

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  progression: "Akkordfolgen",
  fretboard_scale: "Griffbrett: Skalen",
  fretboard_chord: "Griffbrett: Akkorde",
};

export const KIND_LABELS: Record<ExerciseKind, string> = {
  target_note: "Zielton",
  phrasing: "Phrasierung",
  strings: "Saiten benennen",
  scale: "Tonleiter",
  random: "Zufallstöne",
  intervals: "Intervalle",
  chord_builder: "Akkord bauen",
  lick: "Lick",
  arpeggio: "Arpeggio",
  solo: "Solo",
  free_improvisation: "Freie Improvisation",
  rhythm: "Rhythmus",
  call_response: "Frage und Antwort",
  chord_tones: "Akkordtöne",
  transpose: "Transponieren",
};

export const TONE_LABELS: Record<ChordToneRole, string> = {
  root: "Grundton",
  third: "Terz",
  fifth: "Quinte",
  seventh: "Septime",
};
export const TONES = Object.keys(TONE_LABELS) as ChordToneRole[];

export const categoryLabel = (value: string) =>
  isExerciseCategory(value) ? CATEGORY_LABELS[value] : value;
export const kindLabel = (value: string) => (isExerciseKind(value) ? KIND_LABELS[value] : value);

/** Mechanics each category offers. */
export const KINDS_BY_CATEGORY: Record<ExerciseCategory, readonly ExerciseKind[]> = {
  progression: PROGRESSION_KINDS,
  fretboard_scale: FRETBOARD_SCALE_KINDS,
  fretboard_chord: FRETBOARD_CHORD_KINDS,
};

/** Why a combination cannot be published yet, or null when the app can play it. */
export function draftOnlyReason(category: string, kind: string): string | null {
  if (!isExerciseCategory(category) || !isExerciseKind(kind)) return null;
  if (!KINDS_BY_CATEGORY[category].includes(kind)) {
    return `„${KIND_LABELS[kind]}“ passt nicht zur Kategorie „${CATEGORY_LABELS[category]}“.`;
  }
  return null;
}

/** Scale choices for the editor. Later this list can come from `scale_definitions`. */
export interface ScaleOption {
  id: ScaleId;
  label: string;
  mode: Mode;
}

export function scaleOptions(mode?: Mode): ScaleOption[] {
  return SCALE_IDS.map((id) => ({ id, label: SCALES[id].label, mode: SCALES[id].family })).filter(
    (option) => mode === undefined || option.mode === mode,
  );
}

const findScale = (id: unknown) => scaleOptions().find((option) => option.id === id);

/** Positions every standard guitar offers. */
export const EXERCISE_POSITIONS = availablePositions(15);

export const FREE_MAX_LEVEL = 4;
export const FREE_RULE_TEXT = `Free-Regel: Nur Level 1–${FREE_MAX_LEVEL} und höchstens eine veröffentlichte freie Übung pro Level und Kategorie. Freie Akkordfolgen-Übungen sind ohne Anmeldung spielbar.`;

export interface RulesForm {
  tone: string;
  maxNotes: string;
  direction: string;
  hideLabels: boolean;
  mode: Mode;
  scale: string;
  /** "" = whole fretboard. */
  position: string;
  rootPc: string;
  interval: string;
  semitones: string;
  intervalLabel: string;
  hint: string;
  chordQuality: string;
  bars: string;
  minBars: string;
  metronome: boolean;
  pattern: string;
  templateId: string;
}

export interface ExerciseForm {
  /** Slug of the stored exercise; null while creating. */
  originalSlug: string | null;
  originalKind: string | null;
  /** Stored content, kept so fields the form does not know survive an edit. */
  rawContent: JsonObject;
  slug: string;
  category: string;
  kind: string;
  title: string;
  description: string;
  instruction: string;
  steps: string[];
  level: string;
  sortOrder: string;
  isFree: boolean;
  status: ContentStatus;
  rules: RulesForm;
}

export interface ExerciseItem {
  slug: string;
  category: string;
  kind: string;
  title: string;
  description: string;
  instruction: string;
  steps: Json;
  level: number;
  sortOrder: number;
  isFree: boolean;
  status: string;
  content: Json;
  /** True when the exercise only exists in the bundled catalog. */
  bundledOnly: boolean;
}

export function exerciseFromRow(row: ExerciseRow): ExerciseItem {
  return {
    slug: row.slug,
    category: row.category,
    kind: row.kind,
    title: row.title ?? "",
    description: row.description ?? "",
    instruction: row.instruction ?? "",
    steps: row.steps,
    level: row.level,
    sortOrder: row.sort_order,
    isFree: row.is_free,
    status: row.status,
    content: row.content,
    bundledOnly: false,
  };
}

/** Stored rows plus any bundled exercise the table lacks, so the catalog stays editable. */
export function mergeBundledExercises(rows: readonly ExerciseRow[]): ExerciseItem[] {
  const items = rows.map(exerciseFromRow);
  const known = new Set(items.map((item) => item.slug));
  for (const exercise of bundledExercises()) {
    if (known.has(exercise.slug)) continue;
    items.push({
      slug: exercise.slug,
      category: exercise.category,
      kind: exercise.kind,
      title: exercise.title,
      description: exercise.description,
      instruction: exercise.instruction,
      steps: exercise.steps,
      level: exercise.level,
      sortOrder: exercise.sort_order,
      isFree: exercise.is_free,
      status: exercise.status,
      content: exercise.content as JsonObject,
      bundledOnly: true,
    });
  }
  return items;
}

export const isBundledSlug = (slug: string) =>
  bundledExercises().some((exercise) => exercise.slug === slug);

export function defaultRules(kind: string): RulesForm {
  return {
    tone: "third",
    maxNotes: "",
    direction: "up",
    hideLabels: true,
    mode: "minor",
    scale:
      kind === "scale" ||
      kind === "lick" ||
      kind === "arpeggio" ||
      kind === "free_improvisation" ||
      kind === "call_response" ||
      kind === "transpose"
        ? "naturalMinor"
        : "",
    position: kind === "scale" || kind === "lick" || kind === "arpeggio" ? "0" : "",
    rootPc: "",
    interval: kind === "intervals" ? "5" : "",
    semitones: kind === "transpose" ? "2" : "",
    intervalLabel: "",
    hint: "",
    chordQuality: "maj",
    bars: kind === "lick" ? "2" : kind === "call_response" ? "2" : "",
    minBars: kind === "free_improvisation" || kind === "solo" ? "1" : "",
    metronome: kind === "free_improvisation",
    pattern: kind === "rhythm" ? "1 2 3 4" : "",
    templateId: "",
  };
}

const text = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

/** Builds a unique slug from the title. Existing slugs stay unchanged. */
export function uniqueSlug(
  title: string,
  items: readonly { slug: string }[],
  originalSlug: string | null = null,
): string {
  if (originalSlug) return originalSlug;
  const base = slugify(title) || "uebung";
  let slug = base;
  for (let n = 2; items.some((item) => item.slug === slug); n++) slug = `${base}-${n}`;
  return slug;
}

export function emptyExerciseForm(items: readonly ExerciseItem[]): ExerciseForm {
  return {
    originalSlug: null,
    originalKind: null,
    rawContent: {},
    slug: "",
    category: "progression",
    kind: "target_note",
    title: "",
    description: "",
    instruction: "",
    steps: [""],
    level: "1",
    sortOrder: String(nextSortOrder(items)),
    isFree: false,
    status: "draft",
    rules: defaultRules("target_note"),
  };
}

export function exerciseForm(item: ExerciseItem): ExerciseForm {
  const raw = asObject(item.content) ?? {};
  const base = defaultRules(item.kind);
  const scale = findScale(raw["scale"]);
  const steps = Array.isArray(item.steps)
    ? item.steps.filter((step): step is string => typeof step === "string")
    : [];
  return {
    originalSlug: item.slug,
    originalKind: item.kind,
    rawContent: raw,
    slug: item.slug,
    category: item.category,
    kind: item.kind,
    title: item.title,
    description: item.description,
    instruction: item.instruction,
    steps: steps.length > 0 ? steps : [""],
    level: String(item.level),
    sortOrder: String(item.sortOrder),
    isFree: item.isFree,
    status: isContentStatus(item.status) ? item.status : "draft",
    rules: {
      tone: text(raw["tone"]),
      maxNotes: text(raw["maxNotes"]),
      direction: text(raw["direction"]),
      hideLabels: raw["hideLabels"] !== false,
      mode: isMode(raw["mode"]) ? raw["mode"] : (scale?.mode ?? base.mode),
      scale: text(raw["scale"]),
      position: text(raw["position"]),
      rootPc: text(raw["defaultRootPc"]),
      interval: text(raw["interval"]),
      semitones: text(raw["semitones"]),
      intervalLabel: text(raw["intervalLabel"]),
      hint: text(raw["hint"]),
      chordQuality: text(raw["chordQuality"]) || base.chordQuality,
      bars: text(raw["bars"]) || base.bars,
      minBars: text(raw["minBars"]) || base.minBars,
      metronome: raw["metronome"] === true || (raw["metronome"] === undefined && base.metronome),
      pattern: text(raw["pattern"]) || base.pattern,
      templateId: text(raw["templateId"]),
    },
  };
}

export function duplicateExercise(
  item: ExerciseItem,
  items: readonly ExerciseItem[],
): ExerciseForm {
  const title = `${item.title} (Kopie)`;
  return {
    ...exerciseForm(item),
    originalSlug: null,
    slug: uniqueSlug(title, items),
    title,
    isFree: false,
    status: "draft",
  };
}

/** Switches the mechanic and resets its rules. */
export function withKind(form: ExerciseForm, kind: string): ExerciseForm {
  const next = { ...form, kind, rules: defaultRules(kind) };
  return fixStatus(next);
}

export function withCategory(form: ExerciseForm, category: ExerciseCategory): ExerciseForm {
  const kinds = KINDS_BY_CATEGORY[category];
  const next = { ...form, category };
  return (kinds as readonly string[]).includes(form.kind)
    ? fixStatus(next)
    : withKind(next, kinds[0] ?? "phrasing");
}

function fixStatus(form: ExerciseForm): ExerciseForm {
  return form.status === "published" && draftOnlyReason(form.category, form.kind)
    ? { ...form, status: "draft" }
    : form;
}

/** Builds the stored `content` object from the fields of the chosen mechanic. */
export function rulesContent(form: ExerciseForm): JsonObject {
  const r = form.rules;
  const content: JsonObject = {};
  const sameKind = form.originalKind === form.kind;
  if (sameKind) {
    for (const [key, value] of Object.entries(form.rawContent)) {
      // Builder tabs live in `templates`; an exercise only keeps a reference to one.
      if (key === "templateId" || BUILDER_CONTENT_KEYS.has(key)) continue;
      // Fields this mechanic does not edit stay as they were.
      if (!EDITED_RULES[form.kind as ExerciseKind]?.includes(key)) content[key] = value;
    }
  }
  const position = r.position === "" ? null : toInt(r.position);
  switch (form.kind) {
    case "target_note":
      content["tone"] = r.tone;
      break;
    case "phrasing":
      if (r.maxNotes.trim()) content["maxNotes"] = toInt(r.maxNotes);
      break;
    case "strings":
      content["direction"] = r.direction;
      content["hideLabels"] = r.hideLabels;
      content["position"] ??= null;
      break;
    case "random":
      content["hideLabels"] = r.hideLabels;
      content["position"] ??= null;
      break;
    case "scale":
      content["mode"] = r.mode;
      content["scale"] = r.scale;
      content["position"] = position;
      if (r.rootPc !== "") content["defaultRootPc"] = toInt(r.rootPc);
      break;
    case "intervals":
      content["mode"] = r.mode;
      content["position"] ??= null;
      if (r.interval) content["interval"] = r.interval;
      if (r.semitones.trim()) content["semitones"] = toInt(r.semitones);
      if (r.intervalLabel.trim()) content["intervalLabel"] = r.intervalLabel.trim();
      if (r.hint.trim()) content["hint"] = r.hint.trim();
      content["hideLabels"] = r.hideLabels;
      break;
    case "chord_builder":
    case "rhythm":
      content["chordQuality"] = r.chordQuality;
      if (r.rootPc !== "") content["defaultRootPc"] = toInt(r.rootPc);
      if (form.kind === "rhythm" && r.pattern.trim()) content["pattern"] = r.pattern.trim();
      if (r.templateId.trim()) content["templateId"] = r.templateId.trim();
      break;
    case "lick":
      content["bars"] = toInt(r.bars);
      if (r.scale) {
        content["scale"] = r.scale;
        if (r.mode === "major" || r.mode === "minor") content["mode"] = r.mode;
      }
      if (form.category === "fretboard_scale") {
        if (r.position !== "") content["position"] = toInt(r.position);
        else if (form.rawContent["position"] === null) content["position"] = null;
        if (r.rootPc !== "") content["defaultRootPc"] = toInt(r.rootPc);
      }
      if (r.templateId.trim()) content["templateId"] = r.templateId.trim();
      break;
    case "arpeggio":
      if (r.direction === "up" || r.direction === "down") content["direction"] = r.direction;
      if (form.category === "fretboard_chord") {
        content["chordQuality"] = r.chordQuality;
        if (r.rootPc !== "") content["defaultRootPc"] = toInt(r.rootPc);
      } else if (form.category === "fretboard_scale") {
        content["mode"] = r.mode;
        if (r.scale) content["scale"] = r.scale;
        if (r.position !== "") content["position"] = toInt(r.position);
        else if (form.rawContent["position"] === null) content["position"] = null;
        if (r.rootPc !== "") content["defaultRootPc"] = toInt(r.rootPc);
      }
      if (r.templateId.trim()) content["templateId"] = r.templateId.trim();
      break;
    case "solo":
      if (r.minBars.trim()) content["minBars"] = toInt(r.minBars);
      if (r.templateId.trim()) content["templateId"] = r.templateId.trim();
      break;
    case "free_improvisation":
      content["minBars"] = toInt(r.minBars);
      content["metronome"] = r.metronome;
      if (form.category === "fretboard_scale") {
        content["mode"] = r.mode;
        if (r.scale) content["scale"] = r.scale;
        if (r.rootPc !== "") content["defaultRootPc"] = toInt(r.rootPc);
      }
      if (r.templateId.trim()) content["templateId"] = r.templateId.trim();
      break;
    case "call_response":
      content["bars"] = toInt(r.bars);
      if (form.category === "fretboard_scale") {
        content["mode"] = r.mode;
        if (r.scale) content["scale"] = r.scale;
      }
      if (r.templateId.trim()) content["templateId"] = r.templateId.trim();
      break;
    case "chord_tones":
      if ((TONES as string[]).includes(r.tone)) content["tone"] = r.tone;
      if (r.templateId.trim()) content["templateId"] = r.templateId.trim();
      break;
    case "transpose":
      content["semitones"] = toInt(r.semitones);
      if (form.category === "fretboard_scale") {
        content["mode"] = r.mode;
        if (r.scale) content["scale"] = r.scale;
        if (r.rootPc !== "") content["defaultRootPc"] = toInt(r.rootPc);
      }
      if (r.templateId.trim()) content["templateId"] = r.templateId.trim();
      break;
  }
  if (canLinkBuilderTab(form.kind) && r.templateId.trim() && !content["templateId"]) {
    content["templateId"] = r.templateId.trim();
  }
  return content;
}

/** Content that belongs to a saved builder tab and never to an exercise. */
const BUILDER_CONTENT_KEYS = new Set(["events", "frets", "beats"]);

/** Id of the builder tab an exercise links to, or null when it has none. */
export function linkedBuilderId(item: Pick<ExerciseItem, "kind" | "content">): string | null {
  if (!canLinkBuilderTab(item.kind)) return null;
  const id = asObject(item.content)?.["templateId"];
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

const EDITED_RULES: Record<ExerciseKind, string[]> = {
  target_note: ["tone", "templateId"],
  phrasing: ["maxNotes", "templateId"],
  strings: ["direction", "hideLabels"],
  random: ["hideLabels"],
  scale: ["mode", "scale", "position", "defaultRootPc"],
  intervals: ["mode", "interval", "semitones", "intervalLabel", "hint", "hideLabels"],
  chord_builder: ["chordQuality", "defaultRootPc", "templateId"],
  lick: ["bars", "mode", "scale", "position", "defaultRootPc", "templateId"],
  arpeggio: ["direction", "chordQuality", "defaultRootPc", "mode", "scale", "position", "templateId"],
  solo: ["minBars", "templateId"],
  free_improvisation: ["minBars", "metronome", "mode", "scale", "defaultRootPc", "templateId"],
  rhythm: ["chordQuality", "defaultRootPc", "pattern", "templateId"],
  call_response: ["bars", "mode", "scale", "templateId"],
  chord_tones: ["tone", "templateId"],
  transpose: ["semitones", "mode", "scale", "defaultRootPc", "templateId"],
};

export function previewRules(form: ExerciseForm): ExerciseRules {
  return rulesContent(form) as ExerciseRules;
}

function validateRules(form: ExerciseForm, add: (field: string, message: string) => void) {
  const r = form.rules;
  const checkRoot = () => {
    if (r.rootPc !== "" && !(toInt(r.rootPc) >= 0 && toInt(r.rootPc) <= 11)) {
      add("rootPc", "Ungültiger Grundton.");
    }
  };
  switch (form.kind) {
    case "target_note":
      if (!(TONES as string[]).includes(r.tone)) add("tone", "Bitte einen Zielton wählen.");
      break;
    case "phrasing":
      if (r.maxNotes.trim() && !(toInt(r.maxNotes) >= 1 && toInt(r.maxNotes) <= 12)) {
        add("maxNotes", "Die Höchstzahl an Tönen muss zwischen 1 und 12 liegen.");
      }
      break;
    case "strings":
      if (r.direction !== "up" && r.direction !== "down") {
        add("direction", "Bitte eine Richtung wählen.");
      }
      break;
    case "scale": {
      const scale = findScale(r.scale);
      if (!scale) add("scale", "Bitte eine gültige Tonleiter wählen.");
      else if (scale.mode !== r.mode) {
        add("scale", `Die Tonleiter „${scale.label}“ passt nicht zu ${modeLabel(r.mode)}.`);
      }
      if (r.position !== "" && !EXERCISE_POSITIONS.includes(toInt(r.position))) {
        add("position", "Ungültige Lage.");
      }
      checkRoot();
      break;
    }
    case "intervals": {
      const hasSemitones = r.semitones.trim() !== "";
      const semitones = toInt(r.semitones);
      if (!r.interval && !hasSemitones) {
        add("interval", "Bitte ein Intervall wählen oder Halbtöne angeben.");
      }
      if (r.interval && !isInterval(r.interval)) add("interval", "Ungültiges Intervall.");
      if (hasSemitones && !(semitones >= 1 && semitones <= 24)) {
        add("semitones", "Halbtöne müssen zwischen 1 und 24 liegen.");
      } else if (
        hasSemitones &&
        isInterval(r.interval) &&
        interval(r.interval).semitones !== semitones
      ) {
        add(
          "semitones",
          `Das Intervall ${r.interval} hat ${interval(r.interval).semitones} Halbtöne. Passe den Wert an oder lass ihn leer.`,
        );
      }
      if (!r.interval && hasSemitones && !r.intervalLabel.trim()) {
        add("intervalLabel", "Ohne Intervall ist ein Label nötig.");
      }
      break;
    }
    case "chord_builder":
    case "rhythm":
      if (!isQuality(r.chordQuality)) add("chordQuality", "Bitte einen Akkordtyp wählen.");
      checkRoot();
      if (form.kind === "rhythm" && !r.pattern.trim()) {
        add("pattern", "Bitte ein Rhythmusmuster angeben.");
      }
      break;
    case "lick":
      if (!(toInt(r.bars) === 1 || toInt(r.bars) === 2)) {
        add("bars", "Ein Lick dauert 1 oder 2 Takte.");
      }
      if (form.category === "fretboard_scale") {
        const scale = findScale(r.scale);
        if (r.scale && !scale) add("scale", "Bitte eine gültige Tonleiter wählen.");
        else if (scale && scale.mode !== r.mode) {
          add("scale", `Die Tonleiter „${scale.label}“ passt nicht zu ${modeLabel(r.mode)}.`);
        }
        if (r.position !== "" && !EXERCISE_POSITIONS.includes(toInt(r.position))) {
          add("position", "Ungültige Lage.");
        }
        checkRoot();
      }
      break;
    case "arpeggio":
      if (r.direction !== "up" && r.direction !== "down") {
        add("direction", "Bitte eine Richtung wählen.");
      }
      if (form.category === "fretboard_chord") {
        if (!isQuality(r.chordQuality)) add("chordQuality", "Bitte einen Akkordtyp wählen.");
        checkRoot();
      }
      break;
    case "solo":
      if (r.minBars.trim() && !(toInt(r.minBars) >= 1 && toInt(r.minBars) <= 16)) {
        add("minBars", "Die Mindestlänge muss zwischen 1 und 16 Takten liegen.");
      }
      break;
    case "free_improvisation":
      if (!(toInt(r.minBars) >= 1 && toInt(r.minBars) <= 16)) {
        add("minBars", "Freie Improvisation braucht mindestens 1 Takt.");
      }
      if (form.category === "fretboard_scale") {
        const scale = findScale(r.scale);
        if (r.scale && !scale) add("scale", "Bitte eine gültige Tonleiter wählen.");
        checkRoot();
      }
      break;
    case "call_response":
      if (!(toInt(r.bars) >= 1 && toInt(r.bars) <= 4)) {
        add("bars", "Frage und Antwort brauchen 1 bis 4 Takte.");
      }
      break;
    case "chord_tones":
      if (r.tone && !(TONES as string[]).includes(r.tone)) {
        add("tone", "Bitte einen Akkordton wählen oder das Feld leer lassen.");
      }
      break;
    case "transpose":
      if (!(toInt(r.semitones) >= 1 && toInt(r.semitones) <= 11)) {
        add("semitones", "Die Transposition muss zwischen 1 und 11 Halbtönen liegen.");
      }
      break;
  }
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateExercise(
  form: ExerciseForm,
  items: readonly ExerciseItem[],
  status: string = form.status,
): Errors {
  const { errors, add } = collector();
  const others = items.filter((item) => item.slug !== form.originalSlug);
  const slug = form.slug.trim();
  if (!slug) add("slug", "Bitte einen Slug angeben.");
  else if (form.originalSlug !== null && slug !== form.originalSlug) {
    add("slug", "Der Slug einer bestehenden Übung kann nicht geändert werden.");
  } else if (form.originalSlug === null && (!SLUG.test(slug) || slug.length > 100)) {
    add("slug", "Der Slug darf nur Kleinbuchstaben, Ziffern und Bindestriche enthalten.");
  } else if (others.some((item) => item.slug.toLowerCase() === slug.toLowerCase())) {
    add("slug", "Dieser Slug ist bereits vergeben.");
  }

  if (!isExerciseCategory(form.category)) add("category", "Ungültige Kategorie.");
  if (!isExerciseKind(form.kind)) add("kind", "Ungültige Mechanik.");
  else if (
    isExerciseCategory(form.category) &&
    !KINDS_BY_CATEGORY[form.category].includes(form.kind)
  ) {
    add(
      "kind",
      `„${KIND_LABELS[form.kind]}“ passt nicht zur Kategorie „${CATEGORY_LABELS[form.category]}“.`,
    );
  }
  if (!form.title.trim()) add("title", "Bitte einen Titel angeben.");
  if (!form.instruction.trim()) add("instruction", "Bitte eine Anleitung angeben.");
  const steps = form.steps.map((step) => step.trim());
  if (steps.every((step) => !step)) add("steps", "Mindestens ein Schritt ist nötig.");
  else if (steps.some((step) => !step)) add("steps", "Leere Schritte ausfüllen oder entfernen.");
  if (new Set(steps.filter(Boolean)).size !== steps.filter(Boolean).length) {
    add("steps", "Jeder Schritt darf nur einmal vorkommen.");
  }
  const level = toInt(form.level);
  if (!(level >= 1 && level <= 10)) add("level", "Das Level muss zwischen 1 und 10 liegen.");
  else if (form.kind === "free_improvisation" && level !== 10) {
    add("level", "Freie Improvisation ist für Level 10 vorgesehen.");
  }
  if (!validOrder(toInt(form.sortOrder))) add("sortOrder", ORDER_ERROR);

  if (form.isFree && status !== "archived") {
    if (level > FREE_MAX_LEVEL) {
      add("isFree", `Free ist nur bis Level ${FREE_MAX_LEVEL} erlaubt.`);
    }
    const taken = others.find(
      (item) =>
        item.isFree &&
        item.status === "published" &&
        item.category === form.category &&
        item.level === level,
    );
    if (status === "published" && taken) {
      add("isFree", `Auf Level ${level} ist bereits „${taken.title}“ frei.`);
    }
  }

  if (!isContentStatus(status)) add("status", "Ungültiger Status.");
  const reason = draftOnlyReason(form.category, form.kind);
  if (status === "published" && reason) add("status", reason);

  validateRules(form, add);
  return errors;
}

/** Problems in a stored exercise, shown in the list. */
export function exerciseIssues(item: ExerciseItem, items: readonly ExerciseItem[]): string[] {
  const issues: string[] = [];
  if (!Array.isArray(item.steps) || item.steps.some((step) => typeof step !== "string")) {
    issues.push("Die gespeicherten Schritte sind keine gültige Textliste.");
  }
  const raw = asObject(item.content);
  if (!raw) issues.push("Die gespeicherten Regeln sind kein gültiges Objekt.");
  else {
    if (raw["mode"] !== undefined && !isMode(raw["mode"])) issues.push("Unbekannter Modus.");
    if (raw["hideLabels"] !== undefined && typeof raw["hideLabels"] !== "boolean") {
      issues.push("Ungültiger Wert für „Labels verstecken“.");
    }
  }
  if (!isContentStatus(item.status)) issues.push(`Unbekannter Status „${item.status}“.`);
  if (item.status === "archived") return issues;
  return [...issues, ...allErrors(validateExercise(exerciseForm(item), items))];
}

export function exerciseMode(item: ExerciseItem): Mode | null {
  const raw = asObject(item.content);
  if (isMode(raw?.["mode"])) return raw["mode"];
  return findScale(raw?.["scale"])?.mode ?? null;
}

// ------------------------------------------------------------------ lists

export type SortKey = "level" | "sortOrder";

export interface ListFilter {
  search: string;
  status: string;
  category: string;
  level: string;
  mode: string;
  sort: SortKey;
}

export function filterList<
  T extends {
    title: string;
    description: string;
    level: number;
    sortOrder: number;
    status: string;
  },
>(
  items: readonly T[],
  filter: ListFilter,
  read: (item: T) => { key: string; category?: string; mode: Mode | null; extra?: string },
): T[] {
  const query = filter.search.trim().toLowerCase();
  return items
    .filter((item) => {
      const info = read(item);
      if (filter.status && item.status !== filter.status) return false;
      if (filter.category && info.category !== filter.category) return false;
      if (filter.level && String(item.level) !== filter.level) return false;
      if (filter.mode && info.mode !== filter.mode) return false;
      if (!query) return true;
      return [item.title, item.description, info.key, info.extra ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(query);
    })
    .sort(
      (a, b) =>
        (filter.sort === "level"
          ? a.level - b.level || a.sortOrder - b.sortOrder
          : a.sortOrder - b.sortOrder || a.level - b.level) ||
        read(a).key.localeCompare(read(b).key),
    );
}

export const SAVED_MESSAGES: Record<ContentStatus, string> = {
  draft: "Als Entwurf gespeichert.",
  published: "Veröffentlicht.",
  archived: "Archiviert.",
};

export const emptyFilter = (sort: SortKey): ListFilter => ({
  search: "",
  status: "",
  category: "",
  level: "",
  mode: "",
  sort,
});

export const LEVEL_OPTIONS: { value: string; label: string }[] = Array.from(
  { length: 10 },
  (_, index) => ({
    value: String(index + 1),
    label: String(index + 1),
  }),
);

export const MODE_OPTIONS: { value: string; label: string }[] = [
  { value: "major", label: "Dur" },
  { value: "minor", label: "Moll" },
];
