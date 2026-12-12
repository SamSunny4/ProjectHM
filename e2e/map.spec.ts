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
  await page.getByRole("button", { name: /Book Timed/ }).click();
  await expect(
    page.getByRole("heading", { name: /Sree Chithra/ }),
  ).toBeVisible();
  expect(issues).toEqual([]);
});
