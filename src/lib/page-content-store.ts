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
export const PAGE_CONTENT_CHANNEL = "gitarhub-page-content";
const LOAD_TIMEOUT_MS = 4000;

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

function readLocalPage(page: PageId): PageDocument | null {
  return localAll()[page] ?? null;
}

function writeLocalPage(doc: PageDocument): void {
  if (typeof localStorage === "undefined") return;
  const all = localAll();
  all[doc.page] = doc;
  localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
}

/** Last successful database copy, then shipped texts. Used only when the database is unavailable. */
export function emergencyPageDocument(page: PageId): PageDocument {
  return readLocalPage(page) ?? defaultPageDocument(page);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Zeitüberschreitung")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function loadPageDocument(page: PageId): Promise<PageDocument> {
  try {
    const { data, error } = await withTimeout(
      Promise.resolve(
        supabase.from("page_contents").select("document").eq("page", page).maybeSingle(),
      ),
      LOAD_TIMEOUT_MS,
    );
    if (error || !data?.document) return emergencyPageDocument(page);
    const doc = parsePageDocument(page, data.document);
    writeLocalPage(doc);
    return doc;
  } catch {
    return emergencyPageDocument(page);
  }
}

export async function savePageDocument(doc: PageDocument): Promise<void> {
  const { error } = await supabase.from("page_contents").upsert(
    {
      page: doc.page,
      document: doc as unknown as NonNullable<Json>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "page" },
  );
  if (error) throw error;
  writeLocalPage(doc);
  notifyPageContentChanged(doc.page);
}

export function notifyPageContentChanged(page: PageId): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(PAGE_CONTENT_CHANNEL);
  channel.postMessage({ page });
  channel.close();
}

const LIVE_REFRESH = !import.meta.env["VITEST"];

export function pageContentQuery(page: PageId) {
  return queryOptions({
    queryKey: ["page-content", page],
    queryFn: () => loadPageDocument(page),
    placeholderData: () => emergencyPageDocument(page),
    staleTime: LIVE_REFRESH ? 0 : 30_000,
    refetchOnMount: LIVE_REFRESH ? "always" : true,
    refetchOnWindowFocus: LIVE_REFRESH,
    refetchInterval: LIVE_REFRESH ? 5_000 : false,
  });
}
