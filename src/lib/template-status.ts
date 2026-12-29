/**
 * Publishing fields on `templates`. The columns `status` and `sort_order` are
 * optional at runtime, so the app keeps working before the schema is extended.
 */
import type { Tables } from "@/integrations/supabase/types";

export const CONTENT_STATUSES = ["draft", "published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const STATUS_LABELS: Record<ContentStatus, string> = {
  draft: "Entwurf",
  published: "Veröffentlicht",
  archived: "Archiviert",
};

export function isContentStatus(value: unknown): value is ContentStatus {
  return typeof value === "string" && (CONTENT_STATUSES as readonly string[]).includes(value);
}

export type ManagedTemplate = Tables<"templates"> & {
  status?: string | null;
  sort_order?: number | null;
};

export function hasPublishingColumns(template: ManagedTemplate): boolean {
  return "status" in template && "sort_order" in template;
}

export function templateStatus(template: ManagedTemplate): string {
  if (typeof template.status === "string") {
    // A row hidden through the older flag stays hidden.
    return template.status === "published" && !template.is_public ? "draft" : template.status;
  }
  return template.is_public ? "published" : "draft";
}

export function templateSortOrder(template: ManagedTemplate): number {
  return typeof template.sort_order === "number" ? template.sort_order : 0;
}

/** Published templates only, ordered by sort_order; ties keep the incoming order. */
export function publicTemplates<T extends ManagedTemplate>(templates: readonly T[]): T[] {
  const visible = templates.filter((template) => templateStatus(template) === "published");
  const groups = [...new Set(visible.map((template) => template.type))];
  return visible
    .map((template, index) => ({ template, index }))
    .sort(
      (a, b) =>
        groups.indexOf(a.template.type) - groups.indexOf(b.template.type) ||
        templateSortOrder(a.template) - templateSortOrder(b.template) ||
        a.index - b.index,
    )
    .map((entry) => entry.template);
}
