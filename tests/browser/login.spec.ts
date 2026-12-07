import { expect, test } from "@playwright/test";

for (const [app, port] of [["crm", 3000], ["ops", 3001]] as const) {
  for (const width of [390, 1280]) {
    test(`${app} login at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await page.goto(`http://localhost:${port}/login`);
      await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      // Font rasterization varies by OS. Keep reviewed snapshots platform-specific.
      if (process.platform === "darwin") {
        await expect(page).toHaveScreenshot(`${app}-${width}.png`, { animations: "disabled" });
      }
    });
  }
}

test("operator can open brokerage management", async ({ page }) => {
  await page.goto("http://localhost:3001/login");
  await page.locator('input[type=email]').fill("platform@atrium.demo");
  await page.locator('input[type=password]').fill("demo1234");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("http://localhost:3001/");
  await page.goto("http://localhost:3001/organizations");
  await expect(page.locator("main h1").first()).toBeVisible();
  await expect(page).toHaveURL(/\/organizations$/);
});
