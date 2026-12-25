import "server-only";

import { QueryClient } from "@tanstack/react-query";
import { cookies, headers } from "next/headers";
import { cache } from "react";

import { ApiError, pathOf, readResponse } from "./api";
import { backendURL } from "./backend-url";
import type { Me } from "./types";
import { zoneCookie } from "./zone-cookie";

/** When this render began. The layout and the page share it, so they agree on what today is. */
export const renderTime = cache(() => Date.now());

/**
 * A query client for one server render. Its requests carry the visitor's own headers, as
 * the ones that go through the proxy do, so the backend sees the same person either way.
 */
export async function serverQueries(): Promise<QueryClient> {
  const visitor = new Headers(await headers());
  for (const name of ["host", "connection", "content-length", "accept-encoding"]) visitor.delete(name);
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        queryFn: async ({ queryKey }) => {
          let response: Response;
          try {
            response = await fetch(backendURL(`/api/v1${pathOf(queryKey)}`), { headers: visitor });
          } catch {
            throw new ApiError(0, "The on-call service is not responding.");
          }
          return readResponse(response);
        },
      },
    },
  });
}

/** The timezone to render in: the one chosen in this browser, or else the person's own. */
export async function displayZone(me: Me): Promise<string> {
  const chosen = (await cookies()).get(zoneCookie)?.value;
  try {
    if (chosen) return new Intl.DateTimeFormat("en", { timeZone: chosen }).resolvedOptions().timeZone;
  } catch {
    // Not a timezone. Anyone can write a cookie.
  }
  return me.user.timezone;
}
