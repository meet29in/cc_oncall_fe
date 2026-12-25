import { test as base, expect, type APIRequestContext, type BrowserContext } from "@playwright/test";

export const test = base.extend<{ tolerated: RegExp; quietConsole: void }>({
  /** What the browser may complain about. It logs every failed request, and some tests make requests fail on purpose. */
  tolerated: [/Failed to load resource/, { option: true }],
  /** Anything else fails the test, such as a hydration mismatch. */
  quietConsole: [
    async ({ page, tolerated }, use) => {
      const complaints: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" && !tolerated.test(message.text())) complaints.push(message.text());
      });
      page.on("pageerror", (error) => complaints.push(error.message));
      await use();
      expect(complaints).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Calls the API as whoever is signed in, and insists that it works. */
export async function call<T = unknown>(request: APIRequestContext, method: "GET" | "POST" | "PUT" | "DELETE", path: string, data?: unknown): Promise<T> {
  const response = await request.fetch(`/api/v1${path}`, { method, data });
  expect(response.ok(), `${method} ${path}: ${response.status()} ${response.ok() ? "" : await response.text()}`).toBe(true);
  return response.status() === 204 ? (undefined as T) : response.json();
}

/** Signs in as one of the sample people, by first name. Only a development backend allows this. */
export async function signIn(context: BrowserContext, name: string): Promise<string> {
  const users = await call<{ id: string; email: string }[]>(context.request, "GET", "/users");
  const userId = users.find((user) => user.email === `${name}@example.com`)?.id;
  expect(userId, `${name} is not in the sample data`).toBeTruthy();
  await call(context.request, "POST", "/auth/switch-user", { userId });
  return userId!;
}

/** The id of a schedule in the sample data. */
export async function scheduleId(context: BrowserContext, name: string): Promise<string> {
  const schedules = await call<{ id: string; name: string }[]>(context.request, "GET", "/schedules");
  return schedules.find((schedule) => schedule.name === name)!.id;
}

/** A name nothing else has, so that a test finds its own things and can run again. */
export const unique = (what: string) => `${what} ${Date.now().toString(36)}`;

export const pages = ["/", "/incidents", "/schedules", "/swaps", "/escalation-policies", "/services", "/analytics", "/teams", "/settings"];
