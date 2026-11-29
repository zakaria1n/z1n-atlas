import { expect, test } from "@playwright/test";

test("provider sharing control stays aligned and usable", async ({ page }) => {
  await page.route("**/api/providers/models", (route) =>
    route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": "http://localhost:3000" },
      json: {
        models: [{ id: "demo", label: "Demo", compatibility: "advertised" }],
        partial: false,
        notice: "Test model",
      },
    }),
  );
  await page.goto("/settings");
  await page.getByLabel("Provider", { exact: true }).selectOption("google");
  await page.getByLabel("API key").fill("synthetic-key");
  await page.getByRole("button", { name: "Retrieve models" }).click();
  await page.getByLabel("Model", { exact: true }).selectOption("demo");
  const checkbox = page.getByLabel(/Authorize source sharing/);
  await expect(checkbox).toBeVisible();
  const inputBox = await checkbox.boundingBox();
  const labelBox = await checkbox.locator("..").locator("span").boundingBox();
  expect(inputBox?.width).toBeLessThan(32);
  expect(labelBox?.width).toBeGreaterThan(140);
  expect(labelBox!.x).toBeGreaterThan(inputBox!.x);
  await checkbox.check();
  await expect(checkbox).toBeChecked();
});
