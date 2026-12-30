/** Admin forms for lick, solo and chord templates. */
import type { Json } from "@/integrations/supabase/types";
import {
  type ChordContent,
  type LickContent,
  isBuilderTemplateType,
  parseChordContent,
  parseLickContent,
  type BuilderTemplateType,
} from "@/music/core/content";
import {
  emptyChordContent,
  emptyLickContent,
  validateChordShape,
  validateLick,
  originalKeyOf,
} from "@/music/core/builder";
import { METER_IDS, type Meter } from "@/music/core/progression";
import {
  CHORD_QUALITY_IDS,
  SCALE_IDS,
  type ChordQuality,
  type Mode,
  type ScaleId,
  parseKeyId,
} from "@/music/core/theory";
import {
  type ContentStatus,
  type ManagedTemplate,
  isContentStatus,
  templateSortOrder,
  templateStatus,
} from "@/lib/template-status";
import { type Errors, nextSortOrder, toInt } from "@/lib/admin/model";

export const BUILDER_TYPE_LABELS: Record<BuilderTemplateType, string> = {
  lick: "Lick",
  solo: "Solo",
  chord: "Akkord",
};

export interface BuilderItem {
  id: string;
  type: BuilderTemplateType;
  title: string;
  description: string;
  level: number;
  sortOrder: number;
  status: string;
  mode: Mode | null;
  issues: string[];
  lick: LickContent | null;
  chord: ChordContent | null;
}

export interface BuilderForm {
  originalId: string | null;
  id: string;
  type: BuilderTemplateType;
  title: string;
  description: string;
  level: string;
  sortOrder: string;
  status: ContentStatus;
  lick: LickContent;
  chord: ChordContent;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function builderFromRow(row: ManagedTemplate): BuilderItem | null {
  if (!isBuilderTemplateType(row.type)) return null;
  const lick = row.type === "chord" ? null : parseLickContent(row.content);
  const chord = row.type === "chord" ? parseChordContent(row.content) : null;
  const issues: string[] = [];
  if (row.type === "chord") {
    if (!chord) issues.push("Der gespeicherte Akkord ist ungültig.");
    else issues.push(...validateChordShape(chord, originalKeyOf(chord)).issues);
  } else if (!lick) {
    issues.push("Die gespeicherte Melodie ist ungültig.");
  } else {
    issues.push(...validateLick(lick));
  }
  const status = templateStatus(row);
  if (!isContentStatus(status)) issues.push(`Unbekannter Status „${status}“.`);
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    level: row.difficulty,
    sortOrder: templateSortOrder(row),
    status,
    mode: lick?.mode ?? chord?.mode ?? null,
    issues,
    lick,
    chord,
  };
}

export function emptyBuilderForm(
  items: readonly BuilderItem[],
  type: BuilderTemplateType = "lick",
): BuilderForm {
  return {
    originalId: null,
    id: crypto.randomUUID(),
    type,
    title: "",
    description: "",
    level: "1",
    sortOrder: String(nextSortOrder(items)),
    status: "draft",
    lick: emptyLickContent(type === "solo" ? "solo" : "lick"),
    chord: emptyChordContent(),
  };
}

export function builderForm(item: BuilderItem): BuilderForm {
  return {
    originalId: item.id,
    id: item.id,
    type: item.type,
    title: item.title,
    description: item.description,
    level: String(item.level),
    sortOrder: String(item.sortOrder),
    status: isContentStatus(item.status) ? item.status : "draft",
    lick: item.lick ?? emptyLickContent(item.type === "solo" ? "solo" : "lick"),
    chord: item.chord ?? emptyChordContent(),
  };
}

export function duplicateBuilder(item: BuilderItem, items: readonly BuilderItem[]): BuilderForm {
  return {
    ...builderForm(item),
    originalId: null,
    id: crypto.randomUUID(),
    title: `${item.title} (Kopie)`,
    sortOrder: String(nextSortOrder(items)),
    status: "draft",
  };
}

export function builderContent(form: BuilderForm): LickContent | ChordContent {
  return form.type === "chord" ? form.chord : form.lick;
}

export function validateBuilder(form: BuilderForm, items: readonly BuilderItem[]): Errors {
  const errors: Errors = {};
  const add = (field: string, message: string) => {
    (errors[field] ??= []).push(message);
  };
  if (!form.title.trim()) add("title", "Bitte einen Titel angeben.");
  const id = form.id.trim().toLowerCase();
  if (!UUID.test(id)) add("id", "Die ID muss eine UUID sein.");
  else if (items.some((item) => item.id.toLowerCase() === id && item.id !== form.originalId)) {
    add("id", "Diese ID ist bereits vergeben.");
  }
  if (!isBuilderTemplateType(form.type)) add("type", "Bitte Lick, Solo oder Akkord wählen.");
  const level = toInt(form.level);
  if (!(level >= 1 && level <= 10)) add("level", "Das Level muss zwischen 1 und 10 liegen.");
  const order = toInt(form.sortOrder);
  if (!(Number.isInteger(order) && order >= 0 && order <= 100000)) {
    add("sortOrder", "Die Reihenfolge muss eine ganze Zahl ab 0 sein.");
  }
  if (!isContentStatus(form.status)) add("status", "Ungültiger Status.");
  if (form.type === "chord") {
    if (!(CHORD_QUALITY_IDS as string[]).includes(form.chord.quality)) {
      add("quality", "Bitte einen Akkordtyp wählen.");
    }
    if (!parseKeyId(form.chord.originalKey ?? "")) add("originalKey", "Bitte eine Tonart wählen.");
    for (const issue of validateChordShape(form.chord, originalKeyOf(form.chord)).issues) {
      add("chord", issue);
    }
  } else {
    if (!(SCALE_IDS as string[]).includes(form.lick.scale)) add("scale", "Bitte eine Tonleiter wählen.");
    if (form.lick.meter && !(METER_IDS as string[]).includes(form.lick.meter)) {
      add("meter", "Bitte eine Taktart wählen.");
    }
    if (!parseKeyId(form.lick.originalKey ?? "")) add("originalKey", "Bitte eine Tonart wählen.");
    for (const issue of validateLick(form.lick)) add("events", issue);
  }
  return errors;
}

export function builderMode(item: BuilderItem): Mode | null {
  return item.mode;
}

export function asMeter(value: string): Meter {
  return (METER_IDS as string[]).includes(value) ? (value as Meter) : "4/4";
}

export function asScale(value: string, fallback: ScaleId): ScaleId {
  return (SCALE_IDS as string[]).includes(value) ? (value as ScaleId) : fallback;
}

export function asQuality(value: string, fallback: ChordQuality): ChordQuality {
  return (CHORD_QUALITY_IDS as string[]).includes(value) ? (value as ChordQuality) : fallback;
}

export function contentJson(form: BuilderForm): Json {
  return builderContent(form) as unknown as Json;
}
