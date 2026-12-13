import { test, expect } from "../web/testing";
test("park inputs, forecast and event controls", async ({ page }) => {
  await page.goto("/demo");
  await page.locator(".park-chip").click();
  await page.locator(".park-panel summary").first().click();
  await page.getByLabel("Connected clients").fill("6");
  await expect(page.locator(".park-zones b").last()).toHaveText("6");
  await page.getByLabel("Close park sensors").click();
  await page.getByRole("link", { name: "Forecast" }).click();
  await expect(page.locator(".forecast-cards article")).toHaveCount(4, {
    timeout: 12000,
  });
  await expect(page.locator(".hourly-bars button")).toHaveCount(24);
  await page.goto("/operator");
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password").fill(process.env.ROAMIQ_E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Events", exact: true }).click();
  await page.getByLabel("Event name").fill("Garden concert");
  await page.getByRole("button", { name: "Add event" }).click();
  await expect(page.getByText("Garden concert")).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Event name").fill("New concert");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("New concert")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("New concert")).toHaveCount(0);
});

test("demo presentation shows ML models, live SQLite/TinyDB outputs, diagrams, and requirements 1-10", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto("/demo#models");
  await expect(page.getByText("Random Forest Regressor")).toBeVisible();
  await expect(page.getByText("YOLOX Nano ONNX")).toBeVisible();
  await expect(page.getByText("Logistic Regression Ranker")).toBeVisible();
  await expect(page.getByText("14,400 / 2,880")).toBeVisible();
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/demo_models.png" });
  }

  await page.getByRole("link", { name: "Databases" }).click();
  await expect(page.getByText("17 tables")).toBeVisible();
  await expect(page.getByText("2026.12.12-1")).toBeVisible();
  await page.getByRole("tab", { name: "sources & thresholds" }).click();
  await expect(page.locator(".db-scroll table").first()).toContainText("qr_scan");
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/demo_databases.png" });
  }

  await page.getByRole("link", { name: "Flows" }).click();
  await expect(page.getByText("1. System Topology")).toBeVisible();
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/demo_flows.png" });
  }

  await page.getByRole("link", { name: "Reqs 1–10" }).click();
  await expect(page.getByRole("heading", { name: "Cross-Platform Front End" })).toBeVisible();
  await page.getByRole("tab", { name: /#10/ }).click();
  await expect(page.getByRole("heading", { name: "Legacy System Integration" })).toBeVisible();
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/demo_reqs.png" });
  }
});
