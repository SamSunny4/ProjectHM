import { test, expect, type Page } from "../web/testing";

const btn = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });

test("hybrid crowd pipeline · provenance badges, ML booking agent, YOLO garden CV and GPS geofencing", async ({
  page,
  browser,
  baseURL,
}) => {
  const errors: string[] = [];
  const ops = await browser.newPage({
    baseURL,
    viewport: { width: 1280, height: 800 },
  });
  for (const p of [page, ops]) p.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.getByRole("button", { name: /Operator|QR scanner|Gate/i })).toHaveCount(0);
  await expect(page.locator(".riq-card-main")).toContainText("74/100");
  await expect(page.locator(".riq-source-pill")).toContainText("Measured · QR gate");

  // Visitor opt-in GPS geofencing on open space (Kanakakkunnu Palace grounds).
  await page.getByRole("tab", { name: /Kanakakkunnu/ }).click();
  await expect(page.locator(".riq-source-pill")).toContainText(/Simulated baseline|Estimated · GPS geofence/);
  const geoWait = page.waitForResponse(
    (r) => r.url().endsWith("/crowd/geofence/ping") && r.request().method() === "POST",
  );
  await btn(page, /Opt-in GPS check-in/).click();
  expect((await geoWait).ok()).toBe(true);
  await expect(page.locator(".riq-source-pill")).toContainText("Estimated · GPS geofence");

  // Booking screen shows P1 Random Forest Smart Booking Agent recommendation without horizontal overflow.
  await page.getByRole("tab", { name: /Napier/ }).click();
  await btn(page, /Book Timed/).click();
  await expect(page.locator(".agent-note")).toContainText("Smart Booking Agent (ML)");
  await expect(page.locator(".ml-hint").first()).toContainText("ML ");
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);

  // Operator Crowd Lab: primary-source diagnostics, YOLO sample video, ML forecast, and geofence control.
  await ops.goto("/operator");
  await ops.getByLabel("Username").fill("admin");
  await ops.getByLabel("Password").fill(process.env.ROAMIQ_E2E_PASSWORD!);
  await btn(ops, "Sign in").click();
  await expect(btn(ops, "Gate")).toHaveCount(0);
  await expect(ops.getByRole("navigation", { name: "Main" })).toHaveCount(0);

  await btn(ops, "Crowd Lab").click();
  await expect(ops.locator(".crowd-card").first()).toContainText("Napier Museum");
  await expect(ops.locator(".tag.measured").first()).toBeVisible();

  const yoloWait = ops.waitForResponse(
    (r) => r.url().endsWith("/crowd/yolo/sample") && r.request().method() === "POST",
  );
  await btn(ops, /Run YOLO on sample garden video/).click();
  expect((await yoloWait).ok()).toBe(true);
  await expect(ops.getByText(/people detected across/)).toBeVisible();
  await expect(ops.locator("img.cv-preview")).toBeVisible();
  await expect(ops.locator(".crowd-card", { hasText: "Zoo & Gardens" })).toContainText("computer_vision");
  await expect(ops.getByText(/anti-double-counting: true/)).toBeVisible();

  // Verify Random Forest model readout and 320px/390px responsiveness in Crowd Lab.
  await expect(ops.getByText(/RandomForestRegressor/)).toBeVisible();
  await ops.setViewportSize({ width: 320, height: 700 });
  expect(await ops.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  await ops.setViewportSize({ width: 1280, height: 800 });

  // Clear opt-in geofence ping cleanly and sign out.
  await btn(ops, /Clear opt-in ping/).click();
  await btn(ops, "Sign out").click();
  await expect(btn(ops, "Sign in")).toBeVisible();
  await ops.close();
  expect(errors).toEqual([]);
});
