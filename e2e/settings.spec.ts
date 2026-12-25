import { expect, scheduleId, signIn, test } from "./support";

test("the way someone is paged can be changed, and mistakes are pointed out", async ({ page, context }) => {
  await signIn(context, "kenji");
  await page.goto("/settings");
  const section = page.getByRole("region", { name: "How to page you" });
  const save = section.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();
  const count = await section.getByRole("listitem").count();

  await section.getByRole("button", { name: "Add another way" }).click();
  const row = section.getByRole("listitem").nth(count);
  await row.getByRole("combobox").click();
  await page.getByRole("option", { name: "Email" }).click();
  await row.getByRole("spinbutton").fill("500");
  await save.click();
  await expect(row.getByRole("alert")).toBeVisible();

  await row.getByRole("spinbutton").fill("45");
  await save.click();
  await expect(page.getByText("You will be paged this way from now on")).toBeVisible();
  await page.reload();
  await expect(section.getByRole("listitem")).toHaveCount(count + 1);
  await expect(row.getByRole("spinbutton")).toHaveValue("45");
  await expect(row.getByRole("combobox")).toHaveText("Email");

  await row.getByRole("button", { name: /^Remove/ }).click();
  await save.click();
  await expect(section.getByRole("listitem")).toHaveCount(count);
  await expect(save).toBeDisabled();
});

test("changing the timezone changes every time on show, and is remembered", async ({ page, context }) => {
  await signIn(context, "kenji");
  await page.goto(`/schedules/${await scheduleId(context, "Payments primary")}`);
  const shifts = page.getByRole("region", { name: "Shifts in this period" });
  await expect(shifts).toContainText("23:00"); // 06:00 in Los Angeles
  await page.getByRole("button", { name: "Change timezone" }).click();
  await page.getByPlaceholder("Search cities and regions").fill("UTC");
  await page.getByRole("group", { name: "All timezones" }).getByRole("option", { name: /^UTC/ }).click();
  await expect(shifts).toContainText("14:00");
  await expect(shifts).not.toContainText("23:00");
  await page.reload();
  await expect(shifts).toContainText("14:00");
});

test("a calendar address can be made, read without signing in, and taken away", async ({ page, context, request }) => {
  await signIn(context, "kenji");
  await page.goto("/settings#calendar");
  await page.getByRole("button", { name: "Add to calendar" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create a private address" }).click();
  const url = await dialog.getByLabel("Calendar address").inputValue();
  const response = await request.get(new URL(url).pathname);
  expect(response.headers()["content-type"]).toContain("text/calendar");
  expect(await response.text()).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*BEGIN:VEVENT[\s\S]*END:VCALENDAR\r\n$/);
  await dialog.getByRole("button", { name: "Stop sharing" }).click();
  await expect.poll(async () => (await request.get(new URL(url).pathname)).status()).toBe(404);
});
