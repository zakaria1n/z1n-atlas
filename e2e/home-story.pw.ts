import { expect, test } from "@playwright/test";

test("presents the project story accessibly without horizontal overflow", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "A codebase, seen differently." }),
  ).toBeVisible();
  for (const heading of [
    "Begin with the files.",
    "See how the pieces connect.",
    "Trace a feature across layers.",
    "Ask. Inspect. Understand.",
  ]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(
    page.locator('img[src*="atlas-transparent.webp"]'),
  ).toBeVisible();
  await expect(page.locator(".atlas-story-visual")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("keeps the illustration visible with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const path = page.locator(".atlas-path");
  await path.scrollIntoViewIfNeeded();
  await expect(path).toHaveCSS("opacity", "1");
  await expect(path).toHaveCSS("animation-name", "none");
});
