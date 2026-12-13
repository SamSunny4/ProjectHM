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
  await expect(
    page.getByRole("button", { name: "Toilets", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Wastebins", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Wastebins", exact: true }).click();
  await page
    .getByRole("button", { name: "Close building viewer", exact: true })
    .click();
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
  await expect(page.locator(".riq-sheet")).toBeHidden();
  await expect(page.locator(".riq-svg-pin")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /^Zoo entrance, .* crowd/ })).toBeVisible();
  if (process.env.ROAMIQ_SHOTS)
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/fallback.png" });
  await page.locator('[data-stop-id="gallery"]').click();
  await expect(page.locator(".riq-sheet")).toBeVisible();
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

test("phone layouts keep all stop labels and booking actions clear of map controls", async ({
  page,
}) => {
  await page.goto("/");
  const captions = page.locator(".pin-caption");
  await expect(captions).toHaveCount(4);
  for (const [width, height] of [
    [320, 640],
    [360, 740],
    [390, 844],
    [430, 932],
    [1024, 768],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    if (width < 870) {
      await expect(page.locator(".riq-sheet")).toBeHidden();
      await page.locator('[data-stop-id="napier"]').click();
    }
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const controls = Array.from(
              document.querySelectorAll(
                ".map-bar button,.map-tools button,.map-credit,.top nav",
              ),
            ).map((el) => el.getBoundingClientRect());
            const pins = Array.from(
              document.querySelectorAll(".pin-caption,.riq-actions button"),
            ).map((el) => el.getBoundingClientRect());
            return pins.every(
              (r, i) =>
                r.width > 0 &&
                r.left >= 0 &&
                r.right <= innerWidth &&
                r.bottom <= innerHeight &&
                [...controls, ...pins.slice(i + 1)].every(
                  (b) =>
                    !b.width ||
                    r.right <= b.left ||
                    r.left >= b.right ||
                    r.top >= b.bottom ||
                    r.bottom <= b.top,
                ),
            );
          }),
        { message: "Map labels or controls collide at " + width },
      )
      .toBe(true);
    await expect(
      page.getByRole("button", { name: /Book Timed/ }),
    ).toBeInViewport({ ratio: 1 });
    if (width < 870) {
      await page.locator(".sheet-back").click();
      await expect(page.locator(".riq-sheet")).toBeHidden();
    }
  }
});

test("search, city categories and the simple map stay in sync", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".pin-caption")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Search places", exact: true })
    .click();
  const search = page.getByRole("searchbox");
  await search.fill("unmatched query");
  await expect(page.getByText(/No places found/)).toBeVisible();
  await search.fill("Kowdiar");
  const overview = page.waitForResponse((r) =>
    r.url().endsWith("/map/city.geojson"),
  );
  await search.press("Enter");
  expect((await overview).ok()).toBe(true);
  await expect(
    page.getByRole("heading", { name: "Kowdiar Palace" }),
  ).toBeVisible();
  const category = page.getByRole("combobox", { name: "Spot categories" });
  await category.selectOption("Coast & Lakes");
  await expect(page.locator(".city-detail small").first()).toContainText(
    "Coast & Lakes",
  );
  const toggle = page.getByRole("button", { name: /Switch to 2D/ });
  if (await toggle.count()) await toggle.click();
  const listed = await page.locator(".spot-list button").count();
  await expect(
    page.locator("button.flat-spot, .flat-cluster option:not(:disabled)"),
  ).toHaveCount(listed);
  const cluster = page.locator(".flat-cluster select").first();
  await cluster.selectOption({ index: 1 });
  await expect(page.locator(".city-detail h2")).toHaveText(
    await cluster.locator("option:checked").innerText(),
  );
  await page.getByRole("button", { name: "Museum Walk", exact: true }).click();
  await page.locator(".riq-svg-pin").nth(1).click();
  await expect(page.getByRole("tab", { name: /Gallery/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("button", { name: "Expand place details" }).click();
  await expect(
    page.getByRole("heading", { name: "Museum Quarter" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show map" }).click();
  await expect(page.locator(".riq-svg-pin")).toHaveCount(3);
});
test("on-device recommendations work without requests and remember local feedback", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.locator(".pin-caption")).toHaveCount(4);
  await context.setOffline(true);
  const calls: string[] = [];
  await page.route("**/*", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  const launch = page.getByRole("button", { name: "For you" });
  await launch.click();
  const panel = page.getByRole("dialog");
  const first = panel.locator(".suggest-spot").first();
  await expect(first).toContainText("Art Gallery");
  const down = panel.getByRole("button", { name: /Less like Sree/ });
  await down.click();
  await expect(first).not.toContainText("Art Gallery");
  await panel.getByLabel("Adult fare").selectOption("0");
  await expect(panel.locator(".suggest-facts b").first()).toHaveText("Free");
  await page.keyboard.press("Escape");
  await launch.click();
  await expect(panel.getByLabel("Adult fare")).toHaveValue("0");
  await panel.getByLabel("Adult fare").selectOption("-1");
  await expect(down).toHaveAttribute("aria-pressed", "true");
  await panel.getByText("Reset preferences").click();
  await expect(down).toHaveAttribute("aria-pressed", "false");
  expect(calls).toEqual([]);
  await first.click();
  await expect(page.getByRole("tab", { name: /Gallery/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("Museum Walk miniatures respect reduced motion and support rotation and pause", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1250, height: 800 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  if (
    await page.evaluate(
      () => !!document.createElement("canvas").getContext("webgl2"),
    )
  ) {
    await button("Map layers").click();
    await button("Animate visitors").click();
    await button("Map layers").click();
    await button("Pause visitors").click();
    await button("Map layers").click();
    await button("Orbit 3D view").click();
    await button("Map layers").click();
    await button("Stop 3D orbit").click();
    await button("Reset 3D map view").click();
  }
  for (const name of [/Napier/, /Gallery/, /Kanakakkunnu/]) {
    await page.getByRole("tab", { name }).click();
    await button("3D").click();
    const canvas = page.locator(".riq-3d-canvas");
    await expect(canvas).toBeVisible();
    await expect(button("Auto orbit")).toBeVisible();
    const start = await canvas.screenshot();
    await button("Auto orbit").click();
    await expect
      .poll(async () => !(await canvas.screenshot()).equals(start))
      .toBe(true);
    await button("Pause motion").click();
    await button("Wireframe").click();
    await button("Solid View").click();
    await button("Reset").click();
    await button("Close building viewer").click();
  }
});
