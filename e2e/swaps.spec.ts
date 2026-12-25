import { call, expect, scheduleId, signIn, test, unique } from "./support";

interface Swap {
  id: string;
  message: string;
  status: string;
  give: { start: string; end: string };
}
interface Timeline {
  final: { userId: string }[];
  overrides: { id: string; userId: string; reason: string; start: string }[];
}

test("a swap changes the schedule only once the teammate agrees, and both see it at once", async ({ page, context, browser }) => {
  const ravi = await signIn(context, "ravi");
  const elsewhere = await browser.newContext();
  const elena = await signIn(elsewhere, "elena");
  const data = await scheduleId(context, "Data pipelines");
  const message = unique("Dentist, sorry");

  // Elena already has the page open when Ravi asks.
  const hers = await elsewhere.newPage();
  await hers.goto("/swaps");
  await expect(hers.getByRole("heading", { name: "Waiting for you" })).toBeVisible();

  await page.goto("/swaps");
  await page.getByRole("button", { name: "Ask for a swap" }).click();
  const dialog = page.getByRole("dialog", { name: "Ask someone to take a shift" });
  await dialog.getByLabel("Your shift").click();
  await page.getByRole("option", { name: /^Data pipelines/ }).first().click();
  await dialog.getByLabel("Who are you asking?").click();
  await page.getByPlaceholder("Search people").fill("Elena");
  await page.getByRole("option", { name: /Elena Petrova/ }).click();
  await expect(dialog.getByLabel("In return you take")).toHaveText("Nothing, just cover for me");
  await dialog.getByLabel("Message (optional)").fill(message);
  await dialog.getByRole("button", { name: "Send request" }).click();
  await expect(dialog).toBeHidden();

  const swap = (await call<Swap[]>(context.request, "GET", "/swaps")).find((s) => s.message === message)!;
  const timeline = () => call<Timeline>(context.request, "GET", `/schedules/${data}/timeline?from=${swap.give.start}&to=${swap.give.end}`);
  expect((await timeline()).final.map((shift) => shift.userId)).toEqual([ravi]);

  await expect(hers.getByText(message)).toBeVisible();
  const request = hers.locator("div").filter({ hasText: message }).filter({ has: hers.getByRole("button", { name: "Take the shift" }) }).last();
  await request.getByRole("button", { name: "Take the shift" }).click();
  await expect(hers.getByText("Done. The schedule has been changed for both of you.")).toBeVisible();

  // Ravi's page finds out without being reloaded.
  await expect(page.locator("div").filter({ hasText: message }).filter({ hasText: /^You asked Elena PetrovaAgreed/ }).last()).toBeVisible();
  const { final, overrides } = await timeline();
  expect(final.map((shift) => shift.userId)).toEqual([elena]);

  for (const o of overrides.filter((o) => o.userId === elena && o.reason === "swap" && o.start === swap.give.start)) await call(elsewhere.request, "DELETE", `/overrides/${o.id}`);
  expect((await timeline()).final.map((shift) => shift.userId)).toEqual([ravi]);
  await elsewhere.close();
});

test("a request can be withdrawn", async ({ page, context }) => {
  await signIn(context, "ravi");
  const elena = (await call<{ id: string; email: string }[]>(context.request, "GET", "/users")).find((u) => u.email.startsWith("elena"))!.id;
  const me = (await call<{ user: { id: string } }>(context.request, "GET", "/me")).user.id;
  const [from, to] = [0, 60].map((d) => new Date(Date.now() + d * 86_400_000).toISOString());
  const shifts = await call<{ scheduleId: string; start: string; end: string }[]>(context.request, "GET", `/users/${me}/shifts?from=${from}&to=${to}`);
  const shift = shifts.findLast((s) => Date.parse(s.start) > Date.now())!;
  const message = unique("Never mind");
  await call(context.request, "POST", "/swaps", { scheduleId: shift.scheduleId, teammateId: elena, give: { start: shift.start, end: shift.end }, take: null, message });

  await page.goto("/swaps");
  const asked = page.getByRole("region", { name: "You have asked" }).locator("div").filter({ hasText: message }).filter({ has: page.getByRole("button", { name: "Withdraw request" }) }).last();
  await asked.getByRole("button", { name: "Withdraw request" }).click();
  await expect(page.getByRole("region", { name: "Earlier" }).getByText(message)).toBeVisible();
});
