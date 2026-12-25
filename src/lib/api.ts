import type { QueryKey } from "@tanstack/react-query";

/** A request that failed, with a message fit to show as it is. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** What is wrong with each input, by path, such as "layers.0.members". */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function readResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (response.ok && body !== null) return body as T;
  if (body?.error) throw new ApiError(response.status, body.error.message, body.error.fields);
  throw new ApiError(response.status, "The on-call service is not responding. Try again in a moment.");
}

export async function request<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: body === undefined ? headers : { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "You appear to be offline. Check your connection and try again.");
  }
  return readResponse<T>(response);
}

/**
 * The API path a query key stands for. Text parts are path segments, and an object at the
 * end is the query string: ["schedules", id, "timeline", { from, to }].
 */
export function pathOf(key: QueryKey): string {
  const segments = key.filter((part) => typeof part === "string");
  const query = new URLSearchParams();
  for (const part of key) {
    if (typeof part !== "object" || part === null) continue;
    for (const [name, value] of Object.entries(part)) if (value) query.set(name, String(value));
  }
  return `/${segments.join("/")}${query.size > 0 ? `?${query}` : ""}`;
}
