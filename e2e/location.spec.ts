import { test, expect } from "../web/testing";

test("paths require a start and manual location follows the visitor into Audio walk", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-stop-id="napier"]').click();
  const simple = page.getByRole("button", { name: /Switch to 2D/ });
  await expect(
    page.locator(".riq-marker-btn, .riq-svg-pin").first(),
  ).toBeVisible();
  if (await simple.count()) await simple.click();
  const trail = page.locator(".riq-svg-fallback path[stroke-dasharray]");
  await expect(trail).toHaveCount(0);
  const origin = page.getByRole("combobox", {
    name: "Current location",
    exact: true,
  });
  await origin.selectOption("gallery");
  await expect(trail).toHaveCount(1);
  await origin.selectOption("");
  await expect(trail).toHaveCount(0);
  await origin.selectOption("gallery");
  await page.getByRole("button", { name: "Audio walk", exact: true }).click();
  await expect(page.locator(".audio-here strong")).toHaveText("Art Gallery");
  await expect(page.locator("h1").first()).toContainText("Gallery");
  await page.getByText("Choose on zoo map").click();
  await page.getByRole("button", { name: /Tiger,/ }).click();
  await expect(page.locator(".audio-here strong")).toContainText(
    "Bengal tiger",
  );
  await expect(page.locator('[data-zoo-audio="tiger"]')).toBeVisible();
});

test("GPS changes audio stops and the switch disables zoo stops", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    longitude: 76.95505,
    latitude: 8.509077,
    accuracy: 6,
  });
  await page.goto("/walk");
  await page.getByText("Use GPS").click();
  await expect(page.locator(".audio-here strong")).toHaveText("Napier Museum");
  await context.setGeolocation({
    longitude: 76.95432,
    latitude: 8.51015,
    accuracy: 6,
  });
  await expect(page.locator(".audio-here strong")).toContainText("macaque");
  await page.getByText("Choose on zoo map").click();
  const dialog = page.locator(".zoo-guide");
  await expect(dialog.locator('[data-zoo-audio="macaque"]')).toBeVisible();
  await dialog.getByLabel("Audio stops").uncheck();
  await expect(dialog.locator("[data-zoo-audio]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".audio-here strong")).toContainText("off");
});

test("directions stay visible above the map and fit the selected path", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Set current location" }).click();
  const dialog = page.getByRole("dialog", { name: "Walking directions" });
  await dialog
    .getByLabel("Current location", { exact: true })
    .selectOption("gallery");
  await dialog.getByText("Show route", { exact: true }).click();
  await expect(page.locator("[data-walk-route]")).toBeVisible();
  await page.getByRole("button", { name: /Fit walking route/ }).click();
  await expect(page.locator(".route-summary")).toContainText("min");
  await expect(
    page.locator("[data-walk-route] circle").first(),
  ).toBeInViewport();
  await page.getByRole("button", { name: "Set current location" }).click();
  await dialog.getByText("Pick start on map").click();
  await page.locator(".map-frame").click({ position: { x: 180, y: 175 } });
  await expect(page.getByText("Pinned on map").last()).toBeVisible();
});

test("reaching a building opens its inside map with a Back to map button", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".riq-sheet")).toBeHidden();
  await page.locator('[data-stop-id="napier"]').click();
  await expect(page.locator(".riq-sheet")).toBeVisible();
  await page.getByRole("button", { name: "I’m at Napier Museum" }).click();
  const viewer = page.getByRole("dialog", { name: /Interactive 3D and indoor view of Napier Museum/ });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByRole("tab", { name: "Inside Building" })).toHaveAttribute("aria-selected", "true");
  await viewer.getByRole("button", { name: "Back to map" }).click();
  await expect(viewer).toBeHidden();
  await expect(page.locator(".riq-sheet")).toBeHidden();
});
