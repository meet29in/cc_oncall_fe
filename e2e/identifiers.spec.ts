import type { Page } from "@playwright/test";

import { call, expect, signIn, test, unique } from "./support";

const identifierOf = (name: string) => name.toLowerCase().replaceAll(" ", "_");

/** Checks which identifiers the schedule on the page has, the first one first. */
const expectIdentifiers = (page: Page, ...names: string[]) =>
  expect(page.getByRole("region", { name: "Identifiers" }).getByRole("button", { name: /^Copy/ })).toHaveText(names.map((name) => `Copy ${name}`));

test("every schedule has an identifier, and the one it replaces lives on as an alias", async ({ page, context }) => {
  await signIn(context, "jonas");
  const name = unique("Edge Network");
  const [first, second] = [identifierOf(name), `${identifierOf(name)}_v2`];
  await page.goto("/schedules/new");
  const identifier = page.getByRole("textbox", { name: "Identifier" });
  await page.getByRole("button", { name: "Add a person" }).click();
  await page.getByPlaceholder("Search people").fill("Jonas");
  await page.getByRole("option", { name: "Jonas Weber" }).click();

  // It follows the name until someone types their own, and one that is taken is refused.
  await page.getByLabel("Name", { exact: true }).fill(name);
  await expect(identifier).toHaveValue(first);
  await identifier.fill("Payments Primary");
  await page.getByLabel("Name", { exact: true }).fill(`${name} again`);
  await expect(identifier).toHaveValue("payments_primary");
  await page.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Payments primary already has this identifier" })).toBeVisible();

  // Without one it cannot be saved.
  await identifier.fill("");
  await page.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "identifier" })).toBeVisible();
  await expect(identifier).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await expect(identifier).toHaveValue(first);
  await page.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expectIdentifiers(page, first);
  await expect(page.getByRole("button", { name: `Change ${first}` })).toHaveCount(0);

  await page.getByRole("link", { name: "Edit" }).click();
  await identifier.fill(second);
  await expect(page.getByText(`${first} stays as an alias`)).toBeVisible();
  await page.getByRole("button", { name: "Save schedule" }).click();
  await expectIdentifiers(page, second, first);
  await expect(page.getByRole("button", { name: `Change ${first}` })).toBeVisible();
  await expect(page.getByRole("button", { name: `Change ${second}` })).toHaveCount(0);

  // Archiving it lets go of both.
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Archive schedule" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("If an alias is still needed, point it to another schedule first");
  await page.getByRole("button", { name: "Archive schedule" }).click();
  await expect(page).toHaveURL(/\/schedules$/);
  for (const gone of [first, second]) expect((await context.request.get(`/api/v1/oncall/${gone}`)).status()).toBe(404);
});

test("an alias can be pointed to another schedule, and whatever pages it follows", async ({ page, context }) => {
  const jonas = await signIn(context, "jonas");
  const [name, policy, typed] = [unique("SNP Gateways"), unique("Operational alerts"), unique("Operational Gateway")];
  const alias = identifierOf(typed);
  const teams = await call<{ id: string; name: string }[]>(context.request, "GET", "/teams");
  const { id } = await call<{ id: string }>(context.request, "POST", "/schedules", {
    name, identifier: identifierOf(name), description: "", teamId: teams.find((team) => team.name === "Data")!.id, timezone: "UTC",
    layers: [{ name: "Always", timezone: "UTC", anchorDate: "2026-01-05", handoffTime: "09:00", shiftLength: 7, shiftUnit: "days", members: [jonas], restrictions: [], effectiveFrom: null, effectiveUntil: null }],
  });
  const onCall = (identifier: string) => call<object>(context.request, "GET", `/oncall/${identifier}`);

  // Added with the keyboard, in whatever way people write it.
  await page.goto(`/schedules/${id}`);
  await page.getByRole("button", { name: "Add alias" }).click();
  const adding = page.getByRole("dialog", { name: "Add an alias" });
  await adding.getByLabel("Alias").fill("postgres");
  await adding.getByLabel("Alias").press("Enter");
  await expect(adding.getByRole("alert")).toHaveText("Databases already has this identifier.");
  await adding.getByLabel("Alias").fill(typed);
  await adding.getByLabel("Alias").press("Enter");
  await expect(adding).toBeHidden();
  await expectIdentifiers(page, identifierOf(name), alias);
  expect(await onCall(alias)).toMatchObject({ identifier: alias, schedule: { id }, current: { userId: jonas } });

  // A policy that pages the alias reaches whoever is on call where it points.
  await page.goto("/escalation-policies/new");
  await page.getByLabel("Name", { exact: true }).fill(policy);
  await page.getByRole("button", { name: "Choose who to page" }).click();
  await page.getByPlaceholder("Search schedules, people and teams").fill(alias);
  await page.getByRole("option", { name: alias }).click();
  await expect(page.getByRole("region", { name: "If an incident began now" }).getByRole("listitem").filter({ hasText: "At once" })).toContainText("Jonas Weber");
  await page.getByRole("button", { name: "Save policy" }).click();
  await expect(page).toHaveURL(/\/escalation-policies$/);
  await expect(page.getByText(`${alias} points to ${name}`)).toBeVisible();

  // The work moves to another team.
  await page.goto(`/schedules/${id}`);
  await page.getByRole("button", { name: `Change ${alias}` }).click();
  await page.getByRole("menuitem", { name: "Point to another schedule" }).click();
  const pointing = page.getByRole("dialog", { name: `Point ${alias} to another schedule` });
  await pointing.getByLabel("Schedule").click();
  await page.getByPlaceholder("Search schedules").fill("databases");
  await page.getByRole("option", { name: "Databases" }).click();
  await expect(pointing).toContainText(`The ${policy} policy will page whoever is on call for Databases`);
  await expect(pointing).toContainText("only the Platform team and admins can change the alias");
  await pointing.getByRole("button", { name: "Point it there" }).click();
  await expect(pointing).toBeHidden();
  await expectIdentifiers(page, identifierOf(name));

  expect(await onCall(alias)).toEqual({ ...(await onCall("databases")), identifier: alias });
  await page.goto("/escalation-policies");
  await expect(page.getByText(`${alias} points to Databases`)).toBeVisible();

  // Its address opens the other schedule, where it cannot be removed while something pages it.
  await page.goto(`/schedules/${alias}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Databases");
  const remove = async () => {
    await page.getByRole("button", { name: `Change ${alias}` }).click();
    await page.getByRole("menuitem", { name: "Remove alias" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove alias" }).click();
  };
  await remove();
  await expect(page.getByText(`Escalation policies still page ${alias}: ${policy}.`)).toBeVisible();
  await page.getByRole("button", { name: "Go back" }).click();
  const policies = await call<{ id: string; name: string }[]>(context.request, "GET", "/escalation-policies");
  await call(context.request, "DELETE", `/escalation-policies/${policies.find((p) => p.name === policy)!.id}`);
  await remove();
  await expect(page.getByText("This schedule is not here")).toBeVisible();
  await call(context.request, "DELETE", `/schedules/${id}`);
});
