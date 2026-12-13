import { test, expect } from "../web/testing";

test("local Crowd Lab runs YOLOX on the pedestrian clip and keeps separate capacity readings", async ({
  page,
}) => {
  await page.goto("/operator");
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password").fill(process.env.ROAMIQ_E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Crowd Lab" }).click();
  const writes: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST") writes.push(req.url());
  });
  const camera = page.locator(".counter-zone .counter-reading");
  const wifi = page.locator(".counter-wifi .counter-reading");
  await page.getByLabel("Place").selectOption("gallery");
  await page.getByRole("button", { name: "Add camera" }).click();
  await expect(page.getByLabel("Camera (3)")).toBeVisible();
  await page.getByLabel("Camera label").fill("North Hall");
  await page.getByText("Play YOLO demo").click();
  await expect(camera.locator("b")).toHaveText(/^[1-9]\d*$/, {
    timeout: 25000,
  });
  const first = await camera.locator("b").innerText();
  await expect(camera.locator("b")).not.toHaveText(first, { timeout: 12000 });
  await page.getByLabel("Zone capacity").fill("1");
  await expect(camera).toContainText("Over capacity");
  await page.getByText("Stop counter").click();
  await expect(camera).toContainText("No density estimate");
  await page.getByLabel("Nearby Wi-Fi connections").fill("22");
  await page.getByLabel("Excluded devices").fill("2");
  await page.getByLabel("Devices per visitor").fill("1.25");
  await page.getByLabel("Zone capacity").fill("40");
  await expect(wifi).toContainText("40% · Moderate");
  await page.evaluate(() => {
    Object.defineProperty(window, "showOpenFilePicker", {
      value: async () => [
        {
          name: "hotspot.json",
          getFile: async () =>
            new File(
              [JSON.stringify({ at: Date.now(), nearby: 12, state: "On" })],
              "hotspot.json",
            ),
        },
      ],
    });
  });
  await page.getByText("Link Wi-Fi scan file").click();
  await expect(wifi).toContainText("20% · Low");
  await page.getByText("Disconnect file").click();
  await expect(wifi).toContainText("No density estimate");
  expect(writes).toEqual([]);
});
