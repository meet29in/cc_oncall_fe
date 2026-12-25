import type { Page } from "@playwright/test";

import { call, expect, scheduleId, signIn, test, unique } from "./support";

interface Timeline {
  final: { userId: string | null; start: string; end: string }[];
  overrides: { id: string; userId: string; start: string; end: string; note: string }[];
}

const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

async function choosePerson(page: Page, button: string, name: string) {
  await page.getByRole("button", { name: button }).click();
  const menu = page.getByPlaceholder("Search people");
  await menu.fill(name);
  await page.getByRole("option", { name }).click();
  await expect(menu).toHaveCount(0); // It fades out, and the next one could open meanwhile.
}

test("a layered schedule can be built, previewed, saved, edited and archived", async ({ page, context }) => {
  await signIn(context, "priya");
  const name = unique("Follow the sun");
  await page.goto("/schedules/new");
  await page.getByLabel("Name", { exact: true }).fill(name);

  // One layer for business hours leaves gaps, and the preview says so before anything is saved.
  await page.getByLabel("Layer name").fill("Days");
  await choosePerson(page, "Add a person", "Priya Nair");
  await choosePerson(page, "Add a person", "Hana Kim");
  await page.getByLabel("Hands over").click();
  await page.getByRole("option", { name: "Every day" }).click();
  await page.getByLabel("Applies").click();
  await page.getByRole("option", { name: /^Business hours/ }).click();
  await expect(page.getByText(/^Nobody is on call at \d+ times in the next four weeks/)).toBeVisible();

  // A second layer on top fills them.
  await page.getByRole("button", { name: "Add layer" }).click();
  await page.getByRole("menuitem", { name: "Nights and weekends" }).click();
  await expect(page.getByText("is not in the preview yet, because it has nobody in it")).toBeVisible();
  await choosePerson(page, "Add a person", "Kenji Sato");
  await expect(page.getByText("Someone is on call at every moment of the next four weeks.")).toBeVisible();

  await page.getByRole("button", { name: "Save schedule" }).first().click();
  await expect(page).toHaveURL(/\/schedules\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const id = page.url().split("/").at(-1)!;

  // What the server makes of it is what the preview promised.
  const { final } = await call<Timeline>(context.request, "GET", `/schedules/${id}/timeline?from=${days(0.01)}&to=${days(27)}`);
  expect(final.every((shift) => shift.userId !== null)).toBe(true);
  expect(new Set(final.map((shift) => shift.userId)).size).toBe(3);

  // Edits keep the layer that is running, and refuse a schedule with nobody in it.
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByRole("button", { name: /^Nights and weekends/ }).click();
  await page.getByRole("button", { name: "Remove Kenji Sato" }).click();
  await page.getByRole("button", { name: "Save schedule" }).first().click();
  await expect(page.getByRole("alert").filter({ hasText: "Nothing is saved yet" })).toBeVisible();
  await choosePerson(page, "Add a person", "Marcus Lee");
  await page.getByRole("button", { name: "Save schedule" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/schedules/${id}$`));
  await expect(page.getByText("Marcus").first()).toBeVisible();

  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Archive schedule" }).click();
  await page.getByRole("button", { name: "Archive schedule" }).click();
  await expect(page).toHaveURL(/\/schedules$/);
  await expect(page.getByRole("link", { name: "Payments primary", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
});

test("an override covers part of a shift, and cancelling it gives the shift back", async ({ page, context }) => {
  const sofia = await signIn(context, "sofia");
  const mobile = await scheduleId(context, "Mobile");
  const note = unique("Concert");
  const timeline = (from: string, to: string) => call<Timeline>(context.request, "GET", `/schedules/${mobile}/timeline?from=${from}&to=${to}`);
  const onCall = async (at: string) => (await timeline(at, new Date(Date.parse(at) + 60_000).toISOString())).final[0].userId;
  // Part of a shift that belongs to someone else, in the timezone this browser is in.
  const theirs = (await timeline(days(1), days(20))).final.find((s) => s.userId !== sofia && Date.parse(s.end) - Date.parse(s.start) > 6 * 3_600_000)!;
  const local = (hours: number) =>
    new Intl.DateTimeFormat("sv", { timeZone: "America/Los_Angeles", dateStyle: "short", timeStyle: "short" }).format(Date.parse(theirs.start) + hours * 3_600_000).replace(" ", "T");

  await page.goto(`/schedules/${mobile}?date=${local(1).slice(0, 10)}`);
  await page.getByRole("button", { name: "Override", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Override Mobile" });
  await dialog.getByLabel("Who will be on call").click();
  await page.getByPlaceholder("Search people").fill("Sofia");
  await page.getByRole("option", { name: /Sofia Rossi/ }).click();
  await dialog.getByLabel("From").fill("2099-01-05T09:00");
  await dialog.getByLabel("Until").fill("2099-01-05T08:00");
  await dialog.getByRole("button", { name: "Add override" }).click();
  await expect(dialog.getByRole("alert").first()).toBeVisible();

  await dialog.getByLabel("From").fill(local(1));
  await dialog.getByLabel("Until").fill(local(4.5));
  await expect(dialog.getByText("Takes over from")).toBeVisible();
  await dialog.getByLabel("Note (optional)").fill(note);
  await dialog.getByRole("button", { name: "Add override" }).click();
  await expect(dialog).toBeHidden();

  const added = (await timeline(days(0), days(21))).overrides.find((o) => o.note === note)!;
  expect(Date.parse(added.end) - Date.parse(added.start)).toBe(3.5 * 3_600_000);
  expect(await onCall(added.start)).toBe(sofia);
  expect(await onCall(added.end)).toBe(theirs.userId);

  const row = page.getByRole("row").filter({ hasText: note });
  await expect(row).toContainText("Sofia Rossi");
  await row.getByRole("button", { name: /^Cancel override/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel override" }).click();
  await expect(row).toHaveCount(0);
  expect(await onCall(added.start)).toBe(theirs.userId);
});

test("dragging across the final schedule starts an override for that stretch", async ({ page, context }) => {
  await signIn(context, "sofia");
  await page.goto(`/schedules/${await scheduleId(context, "Mobile")}`);
  const track = page.getByRole("group", { name: "Timeline" }).locator(".cursor-pointer");
  const box = (await track.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + (box.width * 4) / 7, y);
  await page.mouse.down();
  await page.mouse.move(box.x + (box.width * 5) / 7, y, { steps: 5 });
  await page.mouse.up();
  const dialog = page.getByRole("dialog", { name: "Override Mobile" });
  const [from, until] = [await dialog.getByLabel("From").inputValue(), await dialog.getByLabel("Until").inputValue()];
  expect(Date.parse(until) - Date.parse(from)).toBe(86_400_000);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
});
