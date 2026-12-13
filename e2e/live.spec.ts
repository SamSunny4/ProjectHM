import { test, expect, type Page } from "../web/testing";
import { writeFileSync } from "node:fs";
const btn = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
async function confirm(page: Page, reason: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Reason").fill(reason);
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog).toBeHidden();
}
async function snapshot(page: Page, label: string) {
  if (process.env.ROAMIQ_SHOTS)
    await page.screenshot({
      path: process.env.ROAMIQ_SHOTS + "/" + label + ".png",
      fullPage: true,
    });
}
test("separate visitor and operator profiles · sales controls, atomic pass, gate and cancellation", async ({
  page,
  browser,
  baseURL,
}) => {
  const ops = await browser.newPage({
    baseURL,
    viewport: { width: 1280, height: 800 },
  });
  const scanner = await browser.newPage({
    baseURL,
    viewport: { width: 1280, height: 800 },
  });
  const errors: string[] = [];
  for (const p of [page, ops, scanner]) p.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Operator|QR scanner|Gate/i })).toHaveCount(0);
  await expect(page.locator(".riq-sheet")).toBeHidden();
  await page.locator('[data-stop-id="napier"]').click();
  await expect(page.locator(".riq-card-main")).toContainText("74/100");
  await expect(page.locator(".riq-quieter-box")).toContainText("Gallery");
  await page.getByRole("tab", { name: /Kanakakkunnu/ }).click();
  await expect(btn(page, /Book Timed/)).toHaveCount(0);
  await page.getByRole("tab", { name: /Napier/ }).click();
  await expect(
    page.locator(".riq-marker-btn, .riq-svg-pin").first(),
  ).toBeVisible({ timeout: 9000 });
  await snapshot(page, "map");
  await btn(page, /Book Timed/).click();
  await expect(btn(page, /Confirm booking/)).toBeDisabled();
  await btn(page, "Sign in to book").click();
  await page.getByRole("tab", { name: "Register" }).click();
  await page.getByLabel("Display name").fill("Asha Nair");
  await page.getByLabel("Username").fill("asha_live");
  await page.getByLabel("Password", { exact: true }).fill("visitor123");
  await page.getByLabel("Confirm password").fill("visitor123");
  await btn(page, "Create account").click();
  await expect(btn(page, /Confirm booking/)).toBeEnabled();
  await btn(page, /City pass/).click();
  await expect(page.locator(".summary")).toContainText("10:00");
  await expect(page.locator(".summary")).toContainText("11:30");
  await snapshot(page, "pass");
  const booked = page.waitForResponse(
    (r) => r.url().endsWith("/bookings") && r.request().method() === "POST",
  );
  await btn(page, /Confirm booking/).click();
  const response = await booked;
  expect(response.ok()).toBe(true);
  const order = await response.json();
  expect(order.totalPaise).toBe(13000);
  await expect(page.locator(".qr")).toHaveCount(2);
  const [napier, gallery] = await page
    .locator(".leg-card code")
    .allTextContents();
  const headers = await response.request().allHeaders();
  const visitor = { "X-CSRF-Token": headers["x-csrf-token"] };
  const request = page.request;
  const path = "/api/v1";
  const again = await request.post(path + "/bookings", {
    headers: { ...visitor, "Idempotency-Key": headers["idempotency-key"] },
    data: response.request().postDataJSON(),
  });
  expect((await again.json()).ref).toBe(order.ref);
  await page.reload();
  await expect(page.locator(".qr")).toHaveCount(2);
  await ops.goto("/operator");
  await ops.getByLabel("Username").fill("admin");
  await ops.getByLabel("Password").fill(process.env.ROAMIQ_E2E_PASSWORD!);
  const signin = ops.waitForResponse(
    (r) => r.url().endsWith("/session") && r.request().method() === "POST",
  );
  await btn(ops, "Sign in").click();
  const staff = { "X-CSRF-Token": (await (await signin).json()).csrfToken };
  await expect(btn(ops, "Gate")).toHaveCount(0);
  await ops.getByLabel("Reference").fill(order.ref);
  await ops.locator(".list button").click();
  await expect(ops.locator(".orders article")).toContainText("Napier Museum");
  await expect(ops.locator(".orders article")).toContainText("Sree Chithra");
  await page.getByRole("button", { name: "Book", exact: true }).click();
  await expect(btn(page, /Confirm booking/)).toBeEnabled();
  // Hold this POST until after the operator pauses sales.
  let allow!: () => void;
  const blocked = new Promise<void>((resolve) => {
    allow = resolve;
  });
  await page.route(
    "**/api/v1/bookings",
    async (route) => {
      await blocked;
      await route.continue();
    },
    { times: 1 },
  );
  const conflict = page.waitForResponse(
    (r) => r.url().endsWith("/bookings") && r.request().method() === "POST",
  );
  await btn(page, /Confirm booking/).click();
  await btn(ops, "Slots").click();
  await btn(ops, "Pause slot").first().click();
  await expect(ops.getByRole("dialog")).toContainText("1 existing");
  await confirm(ops, "Maintenance");
  allow();
  expect((await conflict).status()).toBe(409);
  await expect(page.getByRole("alert")).toContainText("no longer available");
  await expect(ops.locator(".slot-line").first()).toContainText("1/12");
  await btn(ops, "Pause day").click();
  await confirm(ops, "Day test");
  await btn(ops, "Reopen day").click();
  await confirm(ops, "Resume day");
  await expect(ops.locator(".slot-line").first()).toContainText("Slot paused");
  const slot = order.tickets[0].slotId;
  const capacity = await ops.request.patch(path + "/admin/slots/" + slot, {
    headers: staff,
    data: { capacity: 0, reason: "capacity test" },
  });
  expect([409, 422]).toContain(capacity.status());
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await expect(page.locator(".riq-card-main")).toContainText("74/100");
  await ops.request.post(path + "/admin/staff", {
    headers: staff,
    data: { username: "gate_e2e", password: "staffpass123", displayName: "Gate E2E" },
  });
  await scanner.goto("/scanner/entry");
  await expect(scanner.getByRole("heading", { name: "Entry QR scanner · Staff sign in" })).toBeVisible();
  await scanner.getByLabel("Username").fill("gate_e2e");
  await scanner.getByLabel("Password").fill("staffpass123");
  await btn(scanner, "Sign in").click();
  await expect(scanner.getByRole("heading", { name: "Entry QR scanner" })).toBeVisible();
  await expect(btn(scanner, "Exit")).toHaveCount(0);
  await expect(scanner.getByRole("navigation")).toHaveCount(0);
  async function scan(token: string, result: string) {
    await scanner.getByLabel("QR code").fill(token);
    await btn(scanner, /Validate (entry|exit)/).click();
    await expect(scanner.getByRole("status")).toContainText(result);
  }
  const start = Date.now();
  await scan(napier, "Accepted");
  await expect(page.locator(".riq-card-main")).toContainText("75/100", {
    timeout: 4000,
  });
  const elapsed = Date.now() - start;
  expect(elapsed).toBeLessThan(4000);
  await scan(napier, "Rejected");
  await expect(scanner.getByRole("status")).toContainText("75");
  await scanner.getByLabel("Venue").selectOption("gallery");
  await scan(gallery, "Rejected");
  await scanner.goto("/scanner/exit");
  await expect(scanner.getByRole("heading", { name: "Exit QR scanner" })).toBeVisible();
  await expect(btn(scanner, "Entry")).toHaveCount(0);
  await scanner.getByLabel("Venue").selectOption("napier");
  await scan(napier, "Accepted");
  await expect(page.locator(".riq-card-main")).toContainText("74/100", {
    timeout: 4000,
  });
  const cancel = (ref: string) =>
    ops.request.post(path + "/admin/bookings/" + ref + "/cancel", {
      headers: staff,
      data: { reason: "Visitor request" },
    });
  expect((await cancel(order.ref)).status()).toBe(409);
  await page.locator(".riq-quieter-box").click();
  await btn(page, /Book Timed/).click();
  await snapshot(page, "single");
  await btn(page, /Confirm booking/).click();
  await expect(page.locator(".pass-card").first()).toContainText(
    "Single entry",
  );
  const ref = await page
    .locator(".pass-card")
    .first()
    .locator(".sub")
    .first()
    .innerText();
  const code = (await page
    .locator(".pass-card")
    .first()
    .locator("code")
    .textContent())!;
  await btn(ops, "Bookings").click();
  await ops.getByLabel("Reference").fill(ref);
  await ops.locator(".list button").click();
  await btn(ops, "Cancel booking").click();
  await confirm(ops, "Visitor request");
  await expect(ops.locator(".orders article")).toContainText("Visitor request");
  await expect(page.locator(".pass-card").first()).toContainText("cancelled");
  expect((await cancel(ref)).status()).toBe(409);
  expect((await request.get(path + "/admin/bookings")).status()).toBe(403);
  expect(
    (
      await request.post(path + "/admin/bookings/" + ref + "/cancel", {
        headers: visitor,
        data: { reason: "No access" },
      })
    ).status(),
  ).toBe(403);
  await scanner.getByLabel("Venue").selectOption("gallery");
  await scan(code, "Rejected");
  await expect(scanner.getByRole("alert")).toContainText("rejected");
  await snapshot(scanner, "gate");
  const day =
    order.tickets[0].startsAt?.slice(0, 10) ??
    (await (await request.get(path + "/places")).json()).demoNow.slice(0, 10);
  const tomorrow = new Date(Date.parse(day) + 86400000)
    .toISOString()
    .slice(0, 10);
  const inventory = async (date: string) =>
    (await (await request.get(path + "/slots?date=" + date)).json()).slots;
  const last = (await inventory(tomorrow)).filter(
    (s: { remaining: number }) => s.remaining === 1,
  )[0];
  const reserve = (key: string, ids: string[]) =>
    request.post(path + "/bookings", {
      headers: { ...visitor, "Idempotency-Key": key },
      data: { product: ids.length === 1 ? "single" : "pass", slotIds: ids },
    });
  const race = await Promise.all(
    ["one", "two"].map((k) => reserve("last-seat-" + k, [last.id])),
  );
  expect(race.map((r) => r.ok()).sort()).toEqual([false, true]);
  const rows = await inventory(day);
  type Item = { placeId: string; remaining: number; id: string };
  const at = (id: string, index: number) =>
    rows.filter((s: Item) => s.placeId === id)[index];
  expect(at("gallery", 0).remaining).toBe(12);
  const afternoon = [at("napier", 2).id, at("gallery", 3).id];
  await ops.request.patch(path + "/admin/slots/" + afternoon[1], {
    headers: staff,
    data: { blocked: true, reason: "Hold" },
  });
  expect((await reserve("blocked-pair", afternoon)).status()).toBe(409);
  expect(
    (await inventory(day))
      .filter((s: Item) => afternoon.includes(s.id))
      .map((s: Item) => s.remaining),
  ).toEqual([12, 12]);
  const metrics = await (await ops.request.get(path + "/admin/metrics")).json();
  console.log("Map refresh in ms", elapsed, "Metrics", JSON.stringify(metrics));
  if (process.env.ROAMIQ_SHOTS)
    writeFileSync(
      process.env.ROAMIQ_SHOTS + "/rehearsal.json",
      JSON.stringify({ elapsed, metrics }, null, 2),
    );
  await btn(ops, "Sign out").click();
  await expect(btn(ops, "Sign in")).toBeVisible();
  await btn(scanner, "Sign out").click();
  await expect(btn(scanner, "Sign in")).toBeVisible();
  expect(errors).toEqual([]);
  await Promise.all([ops.close(), scanner.close()]);
});
