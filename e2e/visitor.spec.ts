import { test, expect } from "../web/testing";
import f from "../contracts/demo.json";
test("fixture checkout handles network retry with one key, two QR cards and a preserved date", async ({
  page,
}) => {
  const keys: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.replace("/api/v1", "");
    if (path === "/bookings") {
      keys.push(req.headers()["idempotency-key"]);
      if (keys.length === 1) return route.abort("failed");
    }
    const json: Record<string, unknown> = {
      "/session": f.session,
      "/places": f.places,
      "/bookings": f.booking,
      "/me/bookings": f.wallet,
      "/slots": f.slots.find((d) => d.date === url.searchParams.get("date")),
    };
    return route.fulfill({ json: json[path] ?? {} });
  });
  await page.goto("/book");
  await page.locator(".duo").first().getByRole("button").nth(1).click();
  await page.locator(".alternative").click();
  await expect(
    page.locator(".duo").first().getByRole("button").nth(1),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator(".duo").first().getByRole("button").first().click();
  await page.getByRole("button", { name: /City pass/ }).click();
  await expect(page.locator(".figures svg")).toHaveCount(12);
  await page.getByRole("button", { name: /Confirm booking/ }).click();
  await page.getByRole("button", { name: /Retry booking/ }).click();
  await expect(page.locator(".qr")).toHaveCount(2);
  expect(keys[0]).toBeTruthy();
  expect(keys).toEqual([keys[0], keys[0]]);
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
});
