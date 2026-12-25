import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import type { Page } from "@playwright/test";

import { call, expect, signIn, test, unique } from "./support";

// React logs whatever an error page catches.
test.use({ tolerated: /Failed to load resource|The on-call service is not responding|Sign in to continue/ });

test.describe("when the backend does not answer", () => {
  test.beforeEach(({ context }) => signIn(context, "marcus"));

  test("a page says so instead of looking empty, and comes back by itself", async ({ page }) => {
    await page.route("**/api/v1/analytics/**", (route) => route.fulfill({ status: 503 }));
    await page.goto("/analytics");
    await expect(page.getByRole("alert").filter({ hasText: "This page did not load" })).toContainText("pages may not be going out either");
    await page.unroute("**/api/v1/analytics/**");
    await expect(page.getByText("Mean time to acknowledge").first()).toBeVisible({ timeout: 20_000 });
  });

  test("losing live updates is announced, and they resume even after an error response", async ({ page }) => {
    await page.route("**/api/v1/stream", (route) => route.fulfill({ status: 502 }));
    await page.goto("/incidents");
    const banner = page.getByRole("status").filter({ hasText: "Live updates have stopped" });
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await page.unroute("**/api/v1/stream");
    await expect(banner).toHaveCount(0, { timeout: 15_000 });
  });

  test("a connection that dies without a word is replaced", async ({ page }) => {
    const silent = createServer((_, response) => void response.writeHead(200, { "content-type": "text/event-stream" }).write('data: {"type":"resync"}\n\n'));
    await new Promise<void>((ready) => silent.listen(0, "127.0.0.1", ready));
    let connections = 0;
    await page.route("**/api/v1/stream", (route) => (++connections === 1 ? route.continue({ url: `http://127.0.0.1:${(silent.address() as AddressInfo).port}/` }) : route.continue()));
    await page.clock.install();
    await page.goto("/incidents");
    await expect.poll(() => connections).toBe(1);
    await page.clock.fastForward("00:40");
    expect(connections).toBe(1);
    await page.clock.fastForward("00:15");
    await expect.poll(() => connections).toBe(2);
    silent.closeAllConnections();
    silent.close();
  });

  test("a form keeps what was typed when saving fails", async ({ page }) => {
    await page.goto("/swaps");
    await page.getByRole("button", { name: "Add time off" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Note (optional)").fill("Hiking");
    await page.route("**/api/v1/me/time-off", (route) => route.abort());
    await dialog.getByRole("button", { name: "Add time off" }).click();
    await expect(page.getByText("You appear to be offline")).toBeVisible();
    await expect(dialog.getByLabel("Note (optional)")).toHaveValue("Hiking");
  });
});

test("any number of tabs can be open, and all of them stay current", async ({ context }) => {
  await signIn(context, "marcus");
  const [incident] = await call<{ id: string }[]>(context.request, "GET", "/incidents?limit=1");
  const history = (tab: Page) => tab.getByRole("region", { name: "What has happened" });
  const tabs: Page[] = [];
  // Browsers allow six connections to a site over HTTP/1.1.
  for (let i = 0; i < 8; i++) {
    const tab = await context.newPage();
    await tab.goto(`/incidents/${incident.id}`);
    await expect(history(tab)).toBeVisible();
    tabs.push(tab);
  }
  const everyoneSees = async (note: string) => {
    await call(context.request, "POST", `/incidents/${incident.id}/notes`, { note });
    for (const tab of tabs) await expect(history(tab).getByText(note)).toBeVisible();
  };
  await everyoneSees(unique("All eight tabs show this"));
  await tabs.pop()!.close(); // It had the connection, as the last to come to the front.
  await everyoneSees(unique("The others still do"));
});

test("a session that has ended leads to the sign-in page", async ({ page, context }) => {
  await signIn(context, "marcus");
  await page.goto("/teams");
  await page.route("**/api/v1/**", (route) => route.fulfill({ status: 401, json: { error: { kind: "unauthenticated", message: "Sign in to continue." } } }));
  // Going anywhere asks the server for something. The live stream may have found out first, and left already.
  await page.getByRole("link", { name: "Analytics" }).click({ timeout: 2000 }).catch(() => {});
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("signing in with a password, and out again", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("marcus@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /password/i })).toBeVisible();
  await page.getByLabel("Password").fill("on-call-sample");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: /Marcus Lee/ })).toBeVisible();
  await page.getByRole("button", { name: /Marcus Lee/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
