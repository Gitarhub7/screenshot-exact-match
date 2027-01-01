import { QueryClient, dehydrate, hydrate, type DehydratedState } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // Query's dehydrated cache is JSON-safe; the router serializer cannot prove that.
    dehydrate: (() => ({ queryClientState: dehydrate(queryClient) })) as () => never,
    hydrate: (dehydrated) => {
      const state = dehydrated as unknown as { queryClientState: DehydratedState };
      hydrate(queryClient, state.queryClientState);
    },
  });

  return router;
};
