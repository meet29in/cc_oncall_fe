import { expect, pages, scheduleId, signIn, test } from "./support";

const changes = /^(add|new|edit|save|override|ask|acknowledge|resolve|escalate|page again|delete|remove|archive|cover|find cover|connect|change)\b/i;

test("a viewer sees everything and is offered no way to change it", async ({ page, context }) => {
  await signIn(context, "emma");
  const mobile = await scheduleId(context, "Mobile");
  for (const path of [...pages.filter((p) => p !== "/settings"), `/schedules/${mobile}`, "/schedules/payments_primary"]) {
    await page.goto(path);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(main.locator("[data-slot=skeleton]")).toHaveCount(0);
    await expect(main.getByRole("button", { name: changes }), path).toHaveCount(0);
    await expect(main.getByRole("link", { name: changes }), path).toHaveCount(0);
  }
  await page.goto(`/schedules/${mobile}/edit`);
  await expect(page.getByText("You cannot edit this")).toBeVisible();
  await page.goto("/schedules/new");
  await expect(page.getByText("You cannot edit this")).toBeVisible();
});

test("a responder can help out anywhere, but only change what their own teams own", async ({ page, context }) => {
  await signIn(context, "daniel");
  await page.goto(`/schedules/${await scheduleId(context, "Mobile")}`);
  await expect(page.getByRole("button", { name: "Override", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add alias" })).toHaveCount(0);
  await page.goto(`/schedules/${await scheduleId(context, "Payments primary")}`);
  await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add alias" })).toBeVisible();
  await page.goto("/teams");
  await expect(page.getByRole("heading", { name: "Teams" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Add|Edit|Remove|Delete)/ })).toHaveCount(0);
});
