import type { Page } from "@playwright/test";

import { call, expect, signIn, test, unique } from "./support";

async function chooseTarget(page: Page, step: number, search: string, option: RegExp) {
  await page.getByRole("listitem").filter({ has: page.getByLabel(`Minutes to wait after step ${step}`) }).getByRole("button", { name: "Choose who to page" }).click();
  const menu = page.getByPlaceholder("Search schedules, people and teams");
  await menu.fill(search);
  await page.getByRole("option", { name: option }).click();
  await expect(menu).toHaveCount(0); // It fades out, and the next one could open meanwhile.
}

test("an alert becomes an incident, pages someone, and is worked through to the end", async ({ page, context, request }) => {
  await signIn(context, "olivia");
  const rules = await call(context.request, "GET", "/me/notification-rules");
  await call(context.request, "PUT", "/me/notification-rules", [{ channel: "push", delayMinutes: 0 }, { channel: "sms", delayMinutes: 3 }]);
  const [policy, service, title] = [unique("Checkout chain"), unique("Checkout"), unique("Card payments are failing")];

  // Build the escalation chain from the brief: one person, then whoever is secondary, then a team.
  await page.goto("/escalation-policies/new");
  await page.getByLabel("Name", { exact: true }).fill(policy);
  await chooseTarget(page, 1, "Olivia", /Olivia Grant/);
  await page.getByLabel("Minutes to wait after step 1").fill("5");
  await page.getByRole("button", { name: "Add step" }).click();
  await chooseTarget(page, 2, "Payments secondary", /Payments secondary/);
  await page.getByLabel("Minutes to wait after step 2").fill("10");
  await page.getByRole("button", { name: "Add step" }).click();
  await chooseTarget(page, 3, "Mobile", /Mobile.*people/);
  await page.getByLabel("Minutes to wait after step 3").fill("15");
  await page.getByLabel("Times to repeat").fill("2");
  const outlook = page.getByRole("region", { name: "If an incident began now" });
  await expect(outlook.getByRole("listitem").filter({ hasText: "At once" })).toContainText("Olivia Grant");
  await expect(outlook).toContainText("After 5 min");
  await expect(outlook).toContainText("After 15 min");
  await expect(outlook).toContainText("After 3 rounds the paging stops");
  await page.getByRole("button", { name: "Save policy" }).click();
  await expect(page).toHaveURL(/\/escalation-policies$/);
  await expect(page.getByText(policy, { exact: true })).toBeVisible();

  // Connect a service to it.
  await page.goto("/services");
  await page.getByRole("button", { name: "Add service" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Name").fill(service);
  await form.getByLabel("Escalation policy").click();
  await page.getByRole("option", { name: policy }).click();
  await form.getByRole("button", { name: "Add service" }).click();
  await expect(form).toBeHidden();
  const { integrationKey } = (await call<{ name: string; integrationKey: string }[]>(context.request, "GET", "/services")).find((s) => s.name === service)!;
  await page.getByRole("button", { name: `Connect ${service}` }).click();
  await expect(page.getByRole("dialog")).toContainText(integrationKey);
  await page.keyboard.press("Escape");

  // Monitoring reports the same problem twice. It has the key, and no session.
  await page.goto("/incidents");
  await expect(page.getByRole("heading", { name: "Incidents", level: 1 })).toBeVisible();
  const alert = async (data: object) => {
    const response = await request.post("/api/v1/alerts?format=generic", { headers: { "X-Integration-Key": integrationKey }, data: { dedupKey: title, ...data } });
    expect(response.status()).toBe(202);
    return (await response.json()).results[0] as { incidentId: string; outcome: string };
  };
  const first = await alert({ summary: title, severity: "critical" });
  const second = await alert({ summary: title, severity: "critical" });
  expect(second.incidentId).toBe(first.incidentId);

  // It turns up by itself, and so does the page.
  await expect(page.getByRole("region", { name: "Nobody has these yet" }).getByRole("link", { name: title })).toBeVisible();
  const alertIn = (tab: Page) => tab.getByRole("listitem").filter({ hasText: "You are being paged" }).filter({ hasText: title });
  await expect(alertIn(page)).toBeVisible();
  // A tab opened after the page went out shows it too.
  const later = await context.newPage();
  await later.goto("/teams");
  await expect(alertIn(later)).toBeVisible();
  await alertIn(page).getByRole("button", { name: "Open" }).click();
  await expect(page).toHaveURL(new RegExp(`/incidents/${first.incidentId}$`));

  const article = page.getByRole("article");
  await expect(article.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(article).toContainText("2 alerts in all");
  await article.getByRole("button", { name: "Acknowledge" }).click();
  await expect(article.getByRole("button", { name: "Acknowledge" })).toHaveCount(0);
  await expect(alertIn(later)).toHaveCount(0); // Nobody is being paged about it any more.
  await later.close();
  await article.getByLabel("Add a note").fill("The card processor is down. They are on it.");
  await article.getByRole("button", { name: "Add", exact: true }).click();
  const history = page.getByRole("region", { name: "What has happened" });
  await expect(history.getByText("The card processor is down. They are on it.")).toBeVisible();

  // Monitoring sees it recover, while the page is open.
  await alert({ action: "resolve" });
  await expect(article.getByText("by monitoring")).toBeVisible();
  await expect(article.getByRole("button", { name: "Resolve" })).toHaveCount(0);

  // Everything is on record, in order, and the text message that was due in three minutes never went out.
  const detail = await call<{ status: string; timeline: { event: string }[]; notifications: { channel: string; status: string }[] }>(context.request, "GET", `/incidents/${first.incidentId}`);
  expect(detail.status).toBe("resolved");
  expect(detail.timeline.map((entry) => entry.event)).toEqual(["triggered", "escalated", "notified", "acknowledged", "note", "resolved"]);
  expect(detail.notifications.map(({ channel, status }) => `${channel} ${status}`).sort()).toEqual(["push sent", "sms cancelled"]);

  // A policy that something still uses cannot go first.
  await page.goto("/escalation-policies");
  await page.getByText(policy, { exact: true }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete policy" }).click();
  await expect(page.getByText(`Services still use this policy: ${service}`)).toBeVisible();
  await page.goto("/services");
  await page.getByRole("button", { name: `More for ${service}` }).click();
  await page.getByRole("menuitem", { name: "Delete service" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete service" }).click();
  await expect(page.getByText(service, { exact: true })).toHaveCount(0);
  const policies = await call<{ id: string; name: string }[]>(context.request, "GET", "/escalation-policies");
  await call(context.request, "DELETE", `/escalation-policies/${policies.find((p) => p.name === policy)!.id}`);
  await call(context.request, "PUT", "/me/notification-rules", rules);
});
