import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { call, expect, pages, scheduleId, signIn, test } from "./support";

const standards = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** What breaks the accessibility rules that can be checked by machine, contrast included. */
async function violations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(standards).exclude("nextjs-portal").analyze();
  return violations.flatMap(({ id, nodes }) => nodes.map((node) => `${id}: ${node.target.join(" ")} ${node.failureSummary?.split("\n")[1]?.trim() ?? ""}`));
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`every page follows the accessibility rules, ${colorScheme}`, async ({ page, context }) => {
    test.slow();
    await signIn(context, "maya");
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const [incident] = await call<{ id: string }[]>(context.request, "GET", "/incidents?status=triggered,acknowledged");
    const [policy] = await call<{ id: string }[]>(context.request, "GET", "/escalation-policies");
    const schedule = await scheduleId(context, "Platform follow-the-sun");
    const found: Record<string, string[]> = {};
    for (const path of [...pages, "/login", `/incidents/${incident.id}`, `/schedules/${schedule}`, `/schedules/${schedule}/edit`, `/escalation-policies/${policy.id}`]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await expect(page.locator("[data-slot=skeleton]")).toHaveCount(0);
      const problems = await violations(page);
      if (problems.length > 0) found[path] = problems;
    }
    expect(found).toEqual({});
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`dialogs follow the accessibility rules, ${colorScheme}`, async ({ page, context }) => {
    await signIn(context, "maya");
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto(`/schedules/${await scheduleId(context, "Payments primary")}`);
    await page.getByRole("button", { name: "Override", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Change billing" }).click();
    await page.getByRole("menuitem", { name: "Point to another schedule" }).click();
    const pointing = page.getByRole("dialog", { name: "Point billing to another schedule" });
    await pointing.getByLabel("Schedule").click();
    await page.getByRole("option", { name: /Databases/ }).click();
    await expect(pointing).toContainText("only the Platform team and admins can change the alias");
    expect(await violations(page)).toEqual([]);

    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Change billing" }).click();
    await page.getByRole("menuitem", { name: "Remove alias" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.goto("/swaps");
    await page.getByRole("button", { name: "Ask for a swap" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}

test("nothing scrolls sideways on a phone", async ({ page, context }) => {
  await signIn(context, "maya");
  await page.setViewportSize({ width: 360, height: 740 });
  const [incident] = await call<{ id: string }[]>(context.request, "GET", "/incidents?status=triggered,acknowledged");
  const schedule = await scheduleId(context, "Platform follow-the-sun");
  for (const path of [...pages, "/login", `/incidents/${incident.id}`, `/schedules/${schedule}`, `/schedules/${schedule}/edit`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.locator("[data-slot=skeleton]")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBe(0);
    // What is fixed in place can stick out without that.
    const cutOff = () => [...document.querySelectorAll("button, a")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth).map((e) => e.textContent);
    expect(await page.evaluate(cutOff), path).toEqual([]);
  }
});

test("the main tasks can be done with the keyboard alone", async ({ page, context }) => {
  await signIn(context, "maya");
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  await page.goto(`/schedules/${await scheduleId(context, "Payments primary")}`);
  const override = page.getByRole("button", { name: "Override", exact: true });
  await override.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(override).toBeFocused();
});
