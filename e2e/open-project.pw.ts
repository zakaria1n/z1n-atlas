import { expect, test } from "@playwright/test";

test("keeps both source actions on screen on a compact desktop", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.goto("/import");
  const button = page.getByRole("button", { name: "Analyze repository" });
  await expect(button).toBeVisible();
  const bounds = await button.boundingBox();
  expect(bounds && bounds.y + bounds.height).toBeLessThanOrEqual(700);
  const local = await page
    .getByRole("button", { name: "Choose local folder" })
    .boundingBox();
  expect(local).not.toBeNull();
  expect(
    Math.abs(bounds!.y + bounds!.height - (local!.y + local!.height)),
  ).toBeLessThanOrEqual(1);
  await expect(
    page.getByRole("link", { name: "Return to workspace" }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight),
  ).toBeLessThanOrEqual(700);
});

test("presents both project sources and accessible privacy settings", async ({
  page,
}) => {
  await page.goto("/import");
  await expect(
    page.getByRole("heading", { name: "Start with a project." }),
  ).toBeVisible();
  await expect(page.getByLabel("GitHub repository URL")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Choose local folder" }),
  ).toBeVisible();
  await expect(page.getByText("Privacy and analysis limits")).toHaveCount(0);
  await expect(page.getByText("Analysis limits and exclusions")).toHaveCount(0);
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(
    page.getByRole("heading", { name: "Privacy and your project" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
