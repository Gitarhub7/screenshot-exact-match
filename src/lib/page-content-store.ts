import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  defaultPageDocument,
  isPageId,
  parsePageDocument,
  type PageDocument,
  type PageId,
} from "@/lib/page-content";

const LOCAL_KEY = "gitarhub.pageContent";

function localAll(): Partial<Record<PageId, PageDocument>> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: Partial<Record<PageId, PageDocument>> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (isPageId(key)) result[key] = parsePageDocument(key, value);
    }
    return result;
  } catch {
    return {};
  }
}

export function readLocalPage(page: PageId): PageDocument | null {
  return localAll()[page] ?? null;
}

export function writeLocalPage(doc: PageDocument): void {
  if (typeof localStorage === "undefined") return;
  const all = localAll();
  all[doc.page] = doc;
  localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
}

export function cachedPageDocument(page: PageId): PageDocument {
  return readLocalPage(page) ?? defaultPageDocument(page);
}

export async function loadPageDocument(page: PageId): Promise<PageDocument> {
  const fallback = cachedPageDocument(page);
  try {
    const { data, error } = await supabase
      .from("page_contents")
      .select("document")
      .eq("page", page)
      .maybeSingle();
    if (error || !data?.document) return fallback;
    const doc = parsePageDocument(page, data.document);
    writeLocalPage(doc);
    return doc;
  } catch {
    return fallback;
  }
}

export async function savePageDocument(doc: PageDocument): Promise<void> {
  writeLocalPage(doc);
  const { error } = await supabase.from("page_contents").upsert(
    {
      page: doc.page,
      document: doc as unknown as NonNullable<Json>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "page" },
  );
  if (error) throw error;
}

export function pageContentQuery(page: PageId) {
  return queryOptions({
    queryKey: ["page-content", page],
    queryFn: () => loadPageDocument(page),
    placeholderData: () => cachedPageDocument(page),
    staleTime: 30_000,
  });
}
