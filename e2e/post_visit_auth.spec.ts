import { test, expect } from "../web/testing";

test("user register/login and post-sightseeing crowdness rating updates ML forecast", async ({
  page,
  browser,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("tab", { name: "Register" }).click();
  await page.getByLabel("Display name").fill("Meera Menon");
  await page.getByLabel("Username").fill("meera_menon");
  await page.getByLabel("Password", { exact: true }).fill("secret123");
  await page.getByLabel("Confirm password").fill("secret123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Meera Menon" })).toBeVisible();
  await expect(page.getByText("@meera_menon")).toBeVisible();

  // Book a Sree Chithra Art Gallery single ticket while signed in (10:00 AM slot is open).
  await page.getByRole("button", { name: "Explore map" }).click();
  await page.locator('[data-stop-id="gallery"]').click();
  await page.getByRole("button", { name: /Book Timed/ }).click();
  await page.locator(".times .option").first().click();
  const booked = page.waitForResponse(
    (r) => r.url().endsWith("/bookings") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Confirm booking/ }).click();
  expect((await booked).ok()).toBe(true);
  await expect(page.locator(".qr")).toHaveCount(1);
  const qrToken = (await page.locator(".leg-card code").textContent())!;

  // Sign out and sign back in to confirm bookings persist on the registered account.
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Username").fill("meera_menon");
  await page.getByLabel("Password", { exact: true }).fill("secret123");
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await expect(page.getByRole("heading", { name: "Meera Menon" })).toBeVisible();
  await page.getByRole("button", { name: "Open my wallet" }).click();
  await expect(page.locator(".qr")).toHaveCount(1);

  // Operator creates a scanner staff account, then staff scans entry & exit.
  const opReq = await browser.newContext({ baseURL });
  const opLogin = await opReq.request.post("/api/v1/session", {
    data: { role: "operator", username: "admin", password: process.env.ROAMIQ_E2E_PASSWORD! },
  });
  const opCsrf = (await opLogin.json()).csrfToken;
  await opReq.request.post("/api/v1/admin/staff", {
    headers: { "X-CSRF-Token": opCsrf },
    data: { username: "gate_post_visit", password: "staffpass123", displayName: "Gate Staff" },
  });
  await opReq.close();

  const scanner = await browser.newPage({
    baseURL,
    viewport: { width: 1280, height: 800 },
  });
  scanner.on("pageerror", (e) => errors.push(e.message));
  await scanner.goto("/scanner/entry");
  await scanner.getByLabel("Username").fill("gate_post_visit");
  await scanner.getByLabel("Password").fill("staffpass123");
  await scanner.getByRole("button", { name: "Sign in" }).click();
  await scanner.getByLabel("Venue").selectOption("gallery");
  await scanner.getByLabel("QR code").fill(qrToken);
  await scanner.getByRole("button", { name: /Validate entry/ }).click();
  await expect(scanner.getByRole("status")).toContainText("Accepted");

  await scanner.goto("/scanner/exit");
  await scanner.getByLabel("Venue").selectOption("gallery");
  await scanner.getByLabel("QR code").fill(qrToken);
  await scanner.getByRole("button", { name: /Validate exit/ }).click();
  await expect(scanner.getByRole("status")).toContainText("Accepted");
  await scanner.close();

  // Reload wallet after sightseeing -> visitor is prompted to rate crowdness.
  await page.reload();
  await expect(
    page.getByText(/Completed visit at Sree Chithra Art Gallery · Rate crowdness/),
  ).toBeVisible();
  await page
    .locator(".rating-card")
    .first()
    .getByRole("button", { name: /5\s*Packed/ })
    .click();
  const feedbackRes = page.waitForResponse(
    (r) => r.url().endsWith("/crowd/feedback") && r.request().method() === "POST",
  );
  await page
    .locator(".rating-card")
    .first()
    .getByRole("button", { name: /Submit crowdness rating/ })
    .click();
  const fbJson = await (await feedbackRes).json();
  expect(fbJson.model.feedbackSamples).toBeGreaterThanOrEqual(1);
  expect(fbJson.thresholds.moderateMaxPct).toBeLessThan(75);
  await expect(page.getByText(/ML forecast updated:/)).toBeVisible();
  await expect(page.getByText(/Thresholds calibrated:/)).toBeVisible();

  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
  expect(errors).toEqual([]);
});

