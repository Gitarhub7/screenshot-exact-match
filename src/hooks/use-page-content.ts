import { useQuery } from "@tanstack/react-query";
import { defaultPageDocument, type PageId } from "@/lib/page-content";
import { pageContentQuery } from "@/lib/page-content-store";

export function usePageContent(page: PageId) {
  const query = useQuery(pageContentQuery(page));
  return query.data ?? defaultPageDocument(page);
}
