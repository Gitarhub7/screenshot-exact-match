import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type PageId } from "@/lib/page-content";
import {
  emergencyPageDocument,
  PAGE_CONTENT_CHANNEL,
  pageContentQuery,
} from "@/lib/page-content-store";

export function usePageContent(page: PageId) {
  const client = useQueryClient();
  const query = useQuery(pageContentQuery(page));

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(PAGE_CONTENT_CHANNEL);
    channel.onmessage = (event: MessageEvent<{ page?: string }>) => {
      if (!event.data?.page || event.data.page === page) {
        void client.invalidateQueries({ queryKey: ["page-content", page] });
      }
    };
    return () => channel.close();
  }, [client, page]);

  return query.data ?? emergencyPageDocument(page);
}
