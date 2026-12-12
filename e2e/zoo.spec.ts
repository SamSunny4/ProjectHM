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
    await expect(dialog.locator(".zoo-animals")).toHaveCount(1);
    await expect(dialog.locator("img")).toHaveAttribute(
      "src",
      "/map/zoo-skeleton.png",
    );
    await expect(dialog.getByText("Zoo lake", { exact: true })).toBeVisible();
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
