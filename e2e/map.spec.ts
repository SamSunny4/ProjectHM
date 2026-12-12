import { test, expect } from "../web/testing";
test("map renders on desktop and switches to an accessible small-screen route", async ({
  page,
}) => {
  const issues: string[] = [];
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 260));
  });
  page.on("pageerror", (e) => {
    console.log(e.message);
    issues.push(e.message);
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await expect(page.locator(".riq-card-main")).toBeVisible();
  await page.getByRole("button", { name: "Inside", exact: true }).click();
  await expect(page.getByRole("button", { name: "Toilets", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Wastebins", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Wastebins", exact: true }).click();
  await page.getByRole("button", { name: "Close building viewer", exact: true }).click();
  try {
    await expect(page.locator(".riq-marker-btn, .riq-svg-pin")).toHaveCount(3, {
      timeout: 8000,
    });
  } finally {
    if (process.env.ROAMIQ_SHOTS)
      await page.screenshot({
        path: process.env.ROAMIQ_SHOTS + "/desktop.png",
      });
  }
  const toggle = page.getByRole("button", { name: /Switch to 2D/ });
  if (await toggle.count()) await toggle.click();
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator(".riq-svg-pin")).toHaveCount(3);
  if (process.env.ROAMIQ_SHOTS)
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/fallback.png" });
  await page.getByRole("tab", { name: /Gallery/ }).click();
  let releaseSlots!: () => void;
  const slotsPaused = new Promise<void>((resolve) => {
    releaseSlots = resolve;
  });
  await page.route(
    "**/api/v1/slots*",
    async (route) => {
      await slotsPaused;
      await route.continue();
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: /Book Timed/ }).click();
  await expect(page.locator(".skeleton-card .sk-bone").first()).toBeVisible();
  expect(
    await page
      .locator(".skeleton-card .sk-bone")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("sk-shimmer");
  releaseSlots();
  await expect(
    page.getByRole("heading", { name: /Sree Chithra/ }),
  ).toBeVisible();
  expect(issues).toEqual([]);
});
