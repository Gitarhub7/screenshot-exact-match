import { progressionTemplates } from "@/lib/templates";
import type { Template } from "@/lib/data";
import type { PracticeSession } from "@/lib/data";
import { type Key, type Mode, keyFromPc, notePc, parseKeyId } from "@/music/core/theory";
import type { ProgressionContent } from "@/music/core/progression";
import type { Parsed } from "@/lib/templates";

export function keyInMode(key: Key | null | undefined, mode: Mode): Key {
  const pc = key ? notePc(key.tonic) : mode === "major" ? 0 : 9;
  return keyFromPc(pc, mode);
}

export function areaProgress(doneIds: readonly string[], exerciseIds: readonly string[]) {
  const done = new Set(doneIds);
  const total = exerciseIds.length;
  const completed = exerciseIds.filter((id) => done.has(id)).length;
  return {
    completed,
    total,
    ratio: total === 0 ? 0 : completed / total,
  };
}

export function resolveDashboardPractice(options: {
  templates: Template[];
  sessions: PracticeSession[];
  favoriteKeyId?: string | null | undefined;
}): {
  progression: Parsed<ProgressionContent> | undefined;
  key: Key;
} {
  const progressions = progressionTemplates(options.templates);
  const last = options.sessions[0];
  const lastKey = parseKeyId(last?.key) ?? parseKeyId(options.favoriteKeyId ?? undefined);
  const lastTemplate = last?.template_id
    ? progressions.find((entry) => entry.template.id === last.template_id)
    : undefined;
  const progression =
    lastTemplate ??
    progressions.find((entry) => entry.content.mode === (lastKey?.mode ?? "minor")) ??
    progressions[0];
  const mode = progression?.content.mode ?? lastKey?.mode ?? "minor";
  return { progression, key: keyInMode(lastKey, mode) };
}
