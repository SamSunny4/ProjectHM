import { test, expect } from "../web/testing";

test("the Zoo entrance pin opens its own crowd card in both map views", async ({ page }) => {
  await page.route("**/api/v1/crowd", async (route) => {
    const response = await route.fetch();
    const snapshot = await response.json();
    const zoo = snapshot.records.find((record: { placeId: string }) => record.placeId === "zoo");
    Object.assign(zoo, {
      count: 84,
      occupancyPercent: 84,
      source: "computer_vision",
      level: "High",
      estimated: true,
    });
    await route.fulfill({ response, json: snapshot });
  });
  await page.goto("/");
  const pin = page.getByRole("button", { name: "Zoo entrance, High crowd, 84 of 100" });
  const card = page.locator(".riq-card-main");
  await pin.click();
  await expect(card).toContainText("Thiruvananthapuram Zoo & Gardens");
  await expect(card).toContainText("84/100");
  await expect(card).toContainText("Estimated · YOLO CV");
  await expect(page.getByRole("region", { name: "GPS crowd check-ins" })).toBeAttached();
  await page.getByRole("tab", { name: /Gallery/ }).click();
  await expect(card).toContainText("Sree Chithra Art Gallery");

  const flat = page.getByRole("button", { name: /Switch to 2D/ });
  if (await flat.count()) await flat.click();
  await expect(pin).toHaveClass(/flat-zoo-entrance/);
  await pin.click();
  await expect(card).toContainText("84/100");
});

test("visitor and presentation zoo routes", async ({ page }) => {
  for (const demo of [false, true]) {
    await page.setViewportSize(
      demo ? { width: 1280, height: 800 } : { width: 390, height: 844 },
    );
    await page.goto(demo ? "/demo" : "/");
    if (!demo) {
      await page.getByRole("button", { name: "Inside", exact: true }).click();
      await expect(page.locator(".riq-indoor-svg")).toContainText("North");
      await page.getByRole("button", { name: "Close building viewer" }).click();
    }
    await page
      .getByRole("button", { name: demo ? "Zoo map" : "Zoo & Gardens" })
      .click();
    const dialog = page.locator(".zoo-guide");
    await expect(dialog.locator(".animal-pin")).toHaveCount(16);
    await expect(dialog.locator(".zoo-animals")).toHaveCount(1);
    await expect(dialog.locator("img")).toHaveAttribute(
      "src",
      "/map/zoo-skeleton.png",
    );
    await expect(dialog.getByText("Zoo lake", { exact: true })).toBeVisible();
    await expect(dialog.locator("polyline")).toHaveCount(0);
    await dialog.getByLabel("Walking from").selectOption({ label: "Zoo entrance" });
    await dialog.getByRole("button", { name: /Tiger,/ }).click();
    await expect(dialog.locator("polyline").first()).toHaveAttribute(
      "points",
      /^519,726 .*595,492$/,
    );
    await dialog
      .getByRole("button", { name: "Illustrated", exact: true })
      .click();
    await expect(dialog.locator("polyline").first()).toHaveAttribute(
      "points",
      /^517,797 .*593,574$/,
    );
    await expect(dialog.locator("h3")).toHaveText("Tiger");
    const toggle = dialog.locator(".animal-motion");
    if ((await toggle.innerText()) === "Pause animals") await toggle.click();
    await expect(toggle).toHaveText("Animate animals");
    await toggle.click();
    await expect(toggle).toHaveText("Pause animals");
    await expect(dialog.locator("img")).toHaveAttribute(
      "src",
      "/map/zoo-guide.png",
    );
    await dialog
      .getByRole("button", { name: "Visitor board", exact: true })
      .click();
    const overlaps = await dialog.locator(".animal-pin").evaluateAll((pins) => {
      const rects = pins.map((pin) => pin.getBoundingClientRect());
      return rects.some((a, i) =>
        rects
          .slice(i + 1)
          .some(
            (b) =>
              a.left < b.right &&
              a.right > b.left &&
              a.top < b.bottom &&
              a.bottom > b.top,
          ),
      );
    });
    expect(overlaps).toBe(false);
    await expect
      .poll(() =>
        dialog
          .locator("img")
          .evaluate((el: HTMLImageElement) => el.naturalWidth),
      )
      .toBe(1165);
    await dialog.getByRole("button", { name: /Tiger,/ }).click();
    await expect(dialog.locator("h3")).toHaveText("Tiger");
    await expect(dialog.locator("polyline").first()).toHaveAttribute(
      "points",
      /^709,989 .*826,655$/,
    );
    await dialog.getByRole("button", { name: /Quieter/ }).click();
    await expect(dialog.locator("h3")).not.toHaveText("Tiger");
    await dialog.getByRole("button", { name: /Next stop/ }).click();
    await expect(dialog.locator(".zoo-foot")).toContainText("1 / 16");
    await dialog.getByRole("button", { name: "Zoom in on zoo" }).click();
    await dialog.getByRole("button", { name: "Original map" }).click();
    await expect(dialog.locator(".animal-pin")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
});

test("zoo animal audio stops play English and Malayalam on the map, zoo guide, and walk", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto("/");

  // 1. Inside the Zoo & Gardens modal
  await page.getByRole("button", { name: "Zoo & Gardens" }).click();
  const dialog = page.locator(".zoo-guide");
  await dialog.getByRole("button", { name: /Tiger,/ }).click();
  const modalPlayer = dialog.locator('[data-zoo-audio="tiger"]');
  await expect(modalPlayer).toBeVisible();
  await modalPlayer.locator("[data-zoo-audio-play]").click();
  await expect
    .poll(() =>
      modalPlayer
        .locator("[data-zoo-audio-range]")
        .evaluate((el: HTMLInputElement) => Number(el.value)),
    )
    .toBeGreaterThan(0);
  await modalPlayer.locator('[data-zoo-audio-lang="ml-IN"]').click();
  await expect(modalPlayer.locator("[data-zoo-audio-transcript]")).toContainText("ബംഗാൾ കടുവ");
  await expect
    .poll(() =>
      modalPlayer
        .locator("[data-zoo-audio-range]")
        .evaluate((el: HTMLInputElement) => Number(el.value)),
    )
    .toBeGreaterThan(0);
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/zoo_guide_audio.png" });
  }
  await page.keyboard.press("Escape");

  // 2. Directly on the map (switch to 2D fallback markers or click animal dot)
  const to2d = page.getByRole("button", { name: /Switch to 2D/ });
  if (await to2d.count()) await to2d.click();
  await page.getByRole("button", { name: "Sloth bear audio stop" }).click();
  const mapPlayer = page.locator('.zoo-audio-map-dock [data-zoo-audio="sloth-bear"]');
  await expect(mapPlayer).toBeVisible();
  await mapPlayer.locator('[data-zoo-audio-lang="en-IN"]').click();
  await mapPlayer.locator("[data-zoo-audio-play]").click();
  await expect
    .poll(() =>
      mapPlayer
        .locator("[data-zoo-audio-range]")
        .evaluate((el: HTMLInputElement) => Number(el.value)),
    )
    .toBeGreaterThan(0);
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/zoo_map_audio.png" });
  }
  await mapPlayer.getByRole("button", { name: "Next animal audio stop" }).click();
  await expect(page.locator(".zoo-audio-map-dock [data-zoo-audio]")).toHaveAttribute(
    "data-zoo-audio",
    "lion",
  );

  // 3. Dedicated Audio walk page Zoo stops section
  await page.getByRole("button", { name: "Audio walk", exact: true }).click();
  const walkSelect = page.getByLabel("Choose a zoo animal stop");
  await expect(walkSelect).toBeVisible();
  await walkSelect.selectOption("swan");
  const walkZooPlayer = page.locator('[data-zoo-audio="swan"]');
  await expect(walkZooPlayer).toBeVisible();
  await walkZooPlayer.locator('[data-zoo-audio-lang="ml-IN"]').click();
  await walkZooPlayer.locator("[data-zoo-audio-play]").click();
  await expect
    .poll(() =>
      walkZooPlayer
        .locator("[data-zoo-audio-range]")
        .evaluate((el: HTMLInputElement) => Number(el.value)),
    )
    .toBeGreaterThan(0);
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/zoo_walk_audio.png" });
  }
});
