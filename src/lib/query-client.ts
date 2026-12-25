import { MutationCache, QueryCache, QueryClient, isServer } from "@tanstack/react-query";
import { toast } from "sonner";

import { ApiError, pathOf, request } from "./api";

function makeClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: signInAgain }),
    mutationCache: new MutationCache({
      onError: (error) => {
        signInAgain(error);
        // Forms point at the fields themselves.
        const inFields = error instanceof ApiError && Object.keys(error.fields).length > 0;
        if (!inFields && window.location.pathname !== "/login") toast.error(error.message);
      },
    }),
    defaultOptions: {
      queries: {
        queryFn: ({ queryKey }) => request("GET", pathOf(queryKey)),
        // The live stream says when something has changed. This covers for it if it drops.
        staleTime: 30_000,
        // An empty page looks like there is nothing to do. If data never arrived, say so instead.
        throwOnError: (_, query) => query.state.data === undefined,
        retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });
}

/** The session ended while the page was open. */
function signInAgain(error: Error) {
  if (isServer || window.location.pathname === "/login") return;
  // A full page load, so that nothing the last person saw stays in memory.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (error instanceof ApiError && error.status === 401) window.location.assign("/login");
}

let browserClient: QueryClient | undefined;

/** One client for the life of the tab, and a new one for every render on the server. */
export function getQueryClient(): QueryClient {
  if (isServer) return makeClient();
  return (browserClient ??= makeClient());
}
