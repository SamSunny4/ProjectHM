import { test, expect } from "../web/testing";

test("Android/Desktop beforeinstallprompt shows banner, installs cleanly, and stays clear of map actions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("header .brand")).toHaveText("Roamio");
  await expect(page).toHaveTitle("Roamio · Trivandrum");
  await expect(page.locator(".pin-caption")).toHaveCount(4);

  const prevented = await page.evaluate(() => {
    let calls = 0;
    (window as unknown as { __promptCalls?: number }).__promptCalls = 0;
    const ev = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
    };
    ev.prompt = async () => {
      calls += 1;
      (window as unknown as { __promptCalls?: number }).__promptCalls = calls;
    };
    ev.userChoice = Promise.resolve({ outcome: "accepted", platform: "web" });
    window.dispatchEvent(ev);
    return ev.defaultPrevented;
  });
  expect(prevented).toBe(true);

  const banner = page.locator(".install-prompt");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Install Roamio");
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/pwa_prompt_mobile.png" });
  }

  await expect(page.getByRole("button", { name: /Book Timed/ })).toBeInViewport({ ratio: 1 });
  await banner.getByRole("button", { name: "Install app" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __promptCalls?: number }).__promptCalls)).toBe(1);
  await expect(banner).toHaveCount(0);

  await page.getByRole("button", { name: "Audio walk" }).click();
  await expect(page.locator(".install-inline")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.locator(".install-inline")).toHaveCount(0);
});

test("Android Chrome offers a shortcut on insecure Wi-Fi", async ({ browser }) => {
  const page = await browser.newPage({
    userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/131.0.0.0 Mobile",
  });
  await page.addInitScript(() => Object.defineProperty(window, "isSecureContext", { value: false }));
  await page.goto("/");
  await expect(page.locator(".install-prompt")).toContainText("Create shortcut");
  await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0);
  await page.close();
});

test("iOS Safari automatically shows Add to Home Screen banner and remembers dismissal", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  });
  const page = await ctx.newPage();
  await page.goto("/");
  const banner = page.locator(".install-prompt");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Share → Add to Home Screen");
  await expect(page.getByRole("button", { name: /Book Timed/ })).toBeInViewport({ ratio: 1 });
  if (process.env.ROAMIQ_SHOTS) {
    await page.screenshot({ path: process.env.ROAMIQ_SHOTS + "/pwa_ios_mobile.png" });
  }

  await page.getByRole("button", { name: "Dismiss install prompt" }).click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(banner).toHaveCount(0);

  await page.getByRole("button", { name: "Audio walk" }).click();
  await expect(page.locator(".install-inline")).toContainText("Share → Add to Home Screen");
  await ctx.close();
});
