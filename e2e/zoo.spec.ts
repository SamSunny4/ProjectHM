import { test, expect } from "../web/testing";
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
