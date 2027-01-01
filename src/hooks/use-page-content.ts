import { useQuery } from "@tanstack/react-query";
import { type PageId } from "@/lib/page-content";
import { cachedPageDocument, pageContentQuery } from "@/lib/page-content-store";

export function usePageContent(page: PageId) {
  const query = useQuery(pageContentQuery(page));
  return query.data ?? cachedPageDocument(page);
}
