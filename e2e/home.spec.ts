import { call, expect, signIn, test, unique } from "./support";

test("the landing page knows who you are and starts with your own schedules", async ({ page, context }) => {
  const maya = await signIn(context, "maya");
  const schedules = await call<{ name: string; layers: { members: string[] }[] }[]>(context.request, "GET", "/schedules");
  const mine = schedules.filter((s) => s.layers.some((l) => l.members.includes(maya))).map((s) => s.name);
  expect(mine.length).toBeGreaterThan(0);
  expect(mine.length).toBeLessThan(schedules.length);

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^You are (not )?on call/);
  const board = page.getByRole("region", { name: "On-call schedules" });
  await expect(board.getByRole("button", { name: "Mine" })).toHaveAttribute("aria-pressed", "true");
  for (const { name } of schedules) await expect(board.getByRole("link", { name, exact: true })).toHaveCount(mine.includes(name) ? 1 : 0);
});

test("the data is in the page itself, before any script runs", async ({ context }) => {
  await signIn(context, "maya");
  const html = await (await context.request.get("/")).text();
  expect(html).toMatch(/You are (not )?on call/);
  expect(html).toContain("Payments primary");
});

test("a filter can be kept as a favorite, shown first, and removed", async ({ page, context }) => {
  await signIn(context, "priya");
  const name = unique("Payments");
  await page.goto("/");
  const board = page.getByRole("region", { name: "On-call schedules" });

  await board.getByRole("button", { name: "Everyone" }).click();
  await board.getByRole("button", { name: "Filter" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Payments" }).click();
  await page.keyboard.press("Escape");
  await expect(board.getByRole("listitem")).toHaveCount(2);

  await board.getByRole("button", { name: "Save as favorite" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("checkbox").click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  // It is now what the page opens with, on any device.
  await page.reload();
  await expect(board.getByRole("button", { name: `${name} (shown first)` })).toHaveAttribute("aria-pressed", "true");
  await expect(board.getByRole("listitem")).toHaveCount(2);

  await board.getByRole("button", { name: `Change favorite ${name}` }).click();
  await page.getByRole("menuitem", { name: "Remove favorite" }).click();
  await expect(board.getByRole("button", { name })).toHaveCount(0);
  await expect(board.getByRole("button", { name: "Mine" })).toHaveAttribute("aria-pressed", "true");
});
