import { test, expect } from "../web/testing";

test("operator changes update the public calendar and pass availability", async ({
  page,
  browser,
  baseURL,
}) => {
  const ops = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  await ops.goto("/operator");
  await ops.getByLabel("Username").fill("admin");
  await ops.getByLabel("Password").fill(process.env.ROAMIQ_E2E_PASSWORD!);
  await ops.getByRole("button", { name: "Sign in" }).click();
  await ops.getByRole("button", { name: "Booking settings" }).click();
  const days = ops.getByLabel("Maximum days ahead");
  await expect(days).toHaveValue("1");
  async function save() {
    await ops.getByText("Review changes").click();
    await ops.getByLabel("Reason").fill("Seasonal hours");
    await ops.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(ops.getByRole("dialog")).toBeHidden();
  }
  await days.fill("7");
  await ops.getByLabel("Allow City Pass sales").uncheck();
  await ops.getByLabel("Closing time").first().fill("19:00");
  await save();
  await page.goto("/book/napier");
  const date = page.locator("input[type=date]");
  await expect(date).toBeVisible();
  const last = await date.getAttribute("max");
  await date.fill(last!);
  await expect(page.getByRole("button", { name: /City pass/ })).toBeDisabled();
  await expect(page.locator(".times button")).toHaveCount(6);
  await days.fill("0");
  await ops.getByLabel("Pause all new bookings").check();
  await ops.getByLabel("Closing time").first().fill("17:00");
  await save();
  await expect(page.getByText(/New bookings are paused/)).toBeVisible({
    timeout: 8500,
  });
  await expect(page.locator(".date-tile")).toHaveCount(1);
  await days.fill("1");
  await ops.getByLabel("Allow City Pass sales").check();
  await ops.getByLabel("Pause all new bookings").uncheck();
  await save();
  await expect(page.locator(".date-tile")).toHaveCount(2, { timeout: 8500 });
  await ops.close();
});
