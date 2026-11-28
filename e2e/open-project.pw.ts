import { expect, test } from "@playwright/test";

test("presents both project sources and expandable privacy details", async ({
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
  const disclosure = page.getByText("Privacy and analysis limits", {
    exact: true,
  });
  await disclosure.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(/Analysis sends selected source to the configured backend/),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
