import { test, expect, type Page } from "../web/testing";
import fixture from "../contracts/demo.json";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const optional = "/guide/audio/napier/ml-IN.elevenlabs.mp3";
async function download(page: Page) {
  await page.goto("/walk");
  await expect(page.locator("[data-guide-play]")).toBeVisible();
  await page.getByRole("button", { name: "Download walk" }).click();
  await expect(page.getByText("Available offline")).toBeVisible({
    timeout: 16000,
  });
}
async function playAndSeek(page: Page) {
  const play = page.locator("[data-guide-play]");
  await expect(play).toHaveAttribute("aria-label", "Play narration");
  await play.click();
  await expect(play).toHaveAttribute("aria-label", "Pause narration");
  const range = page.locator("[data-guide-range]");
  await expect
    .poll(() => range.evaluate((el: HTMLInputElement) => Number(el.value)))
    .toBeGreaterThan(0);
  await range.fill("5");
  await expect
    .poll(() => range.evaluate((el: HTMLInputElement) => Number(el.value)))
    .toBeGreaterThan(5);
  await play.click();
  await expect(play).toHaveAttribute("aria-label", "Play narration");
}
test("heritage and zoo tracks play offline, keep the previous pack on failure, and support seeking", async ({
  page,
  context,
}) => {
  await download(page);
  const url = "**/map/zoo-audio/tiger/en-IN.mp3?save=1";
  await page.route(url, (r) =>
    r.fulfill({ body: "not audio", contentType: "audio/mpeg" }),
  );
  await page.getByRole("button", { name: "Update walk" }).click();
  await expect(page.getByRole("alert")).toContainText("incomplete");
  await page.unroute(url);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Available offline")).toBeVisible();
  for (const stop of fixture.walk.stops) {
    await page.locator('[data-guide-stop="' + stop.id + '"]').click();
    for (const locale of ["en-IN", "ml-IN"] as const) {
      await page.locator('[data-guide-lang="' + locale + '"]').click();
      await expect(page.locator("[data-guide-transcript]")).toContainText(
        stop.tracks[locale].transcript,
      );
      await playAndSeek(page);
    }
  }
  if (process.env.ROAMIQ_SHOTS)
    await page.screenshot({
      path: process.env.ROAMIQ_SHOTS + "/walk.png",
      fullPage: true,
    });
  await page.reload();
  await expect(page.locator("[data-stop-id=palace]")).toHaveAttribute(
    "data-locale",
    "ml-IN",
  );
  await expect(page.getByText("Zoo audio saved for offline use")).toBeVisible();
  const animal = page.locator('[data-zoo-audio="tiger"]');
  const animalPlay = animal.locator("[data-zoo-audio-play]");
  await animal.getByRole("button", { name: "English" }).click();
  await animalPlay.click();
  await expect.poll(() => animal.locator("[data-zoo-audio-range]").inputValue().then(Number)).toBeGreaterThan(0);
  await animal.locator('[data-zoo-audio-lang="ml-IN"]').click();
  await expect(animal.locator("[data-zoo-audio-transcript]")).toContainText("ബംഗാൾ കടുവ");
  await expect.poll(() => animal.locator("[data-zoo-audio-range]").inputValue().then(Number)).toBeGreaterThan(0);
  const urls = await page.evaluate(async () =>
    (
      await Promise.all(
        (await caches.keys()).map(async (k) =>
          (await (await caches.open(k)).keys()).map((r) => r.url),
        ),
      )
    ).flat(),
  );
  expect(urls.some((u) => u.includes("/api/v1/"))).toBe(false);
  expect(urls.filter((u) => u.includes("/guide/audio/") && u.endsWith(".mp3"))).toHaveLength(6);
  expect(urls.filter((u) => u.includes("/map/zoo-audio/") && u.endsWith(".mp3"))).toHaveLength(44);
  await page.getByRole("button", { name: "Book", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Confirm booking/ }),
  ).not.toBeEnabled();
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await expect(page.locator(".riq-card-main")).toBeVisible();
  await expect(page.getByRole("button", { name: /Operator|QR scanner|Gate/i })).toHaveCount(0);
  await page.goto("/operator");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
  await page.goto("/scanner");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
});
test("optional test clip, then offline decode error falls back once to Malayalam", async ({
  page,
  context,
}) => {
  await page.route("**/api/v1/walk", (r) =>
    r.fulfill({ json: fixture.walkWithDemo }),
  );
  // Exercise the seventh URL with the same approved local recording, never a live speech service.
  const bytes = readFileSync(resolve("../guide/dist/audio/napier/ml-IN.mp3"));
  await page.route("**" + optional + "*", (r) =>
    r.fulfill({ body: bytes, contentType: "audio/mpeg" }),
  );
  await download(page);
  await context.setOffline(true);
  await page.reload();
  await page.locator('[data-guide-lang="ml-IN"]').click();
  await expect(page.locator("[data-guide-credit]")).toContainText("ElevenLabs");
  await playAndSeek(page);
  await page.evaluate(async (url) => {
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith("roamiq-walk-"))!,
    );
    await cache.put(
      url,
      new Response("corrupt", { headers: { "Content-Type": "audio/mpeg" } }),
    );
  }, optional);
  await page.reload();
  await expect(page.locator("[data-guide-credit]")).not.toContainText(
    "ElevenLabs",
  );
  await expect(page.locator("[data-guide-transcript]")).toContainText(
    "നേപ്പിയർ",
  );
  await playAndSeek(page);
  await page.evaluate(async (url) => {
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith("roamiq-walk-"))!,
    );
    await cache.delete(url);
  }, optional);
  await page.reload();
  await expect(page.getByText("Available offline")).toBeVisible();
  await expect(page.locator("[data-guide-credit]")).not.toContainText(
    "ElevenLabs",
  );
  await playAndSeek(page);
});
test("missing base prevents readiness, missing optional recording does not", async ({
  page,
  context,
}) => {
  await page.route("**/api/v1/walk", (r) =>
    r.fulfill({ json: fixture.walkWithDemo }),
  );
  const base = "**/guide/audio/gallery/ml-IN.mp3?save=1";
  await page.route(base, (r) => r.fulfill({ status: 404 }));
  await page.goto("/walk");
  await page.getByRole("button", { name: "Download walk" }).click();
  await expect(page.getByRole("alert")).toContainText("incomplete");
  await expect(page.getByText("Available offline")).toHaveCount(0);
  await page.unroute(base);
  await page.getByRole("button", { name: "Retry download" }).click();
  await expect(page.getByText("Available offline")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.locator('[data-guide-lang="ml-IN"]').click();
  await expect(page.locator("[data-guide-credit]")).not.toContainText(
    "ElevenLabs",
  );
  await playAndSeek(page);
});
