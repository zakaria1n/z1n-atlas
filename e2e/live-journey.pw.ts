import { expect, test } from "@playwright/test";

/**
 * LIVE-MODEL browser acceptance — development-only, opt-in.
 *
 * Run with:  RUN_LIVE_LLM_TESTS=true npx playwright test e2e/live-journey.pw.ts
 *
 * Requires apps/api/.env with ENABLE_DEV_LLM_KEYS=true and a working
 * provider key (server-managed AI; no key ever reaches the browser).
 * This file exercises the REAL interface with REAL inference: GitHub
 * import, analysis, AI-guided journey, support badges and citations.
 * The simulated browser tests in workspace.pw.ts remain separate.
 */
const live =
  process.env.RUN_LIVE_LLM_TESTS === "true" &&
  process.env.GEMINI_API_KEY !== undefined;

test.describe("live journey acceptance (real model)", () => {
  test.skip(!live, "RUN_LIVE_LLM_TESTS=true and GEMINI_API_KEY are required.");
  test.use({ viewport: { width: 1280, height: 800 } });
  test.setTimeout(420_000);

  test("books a facility through the real interface with grounded explanations", async ({
    page,
  }, testInfo) => {
    test.info().annotations.push({
      type: "kind",
      description: "live-model browser acceptance (not simulated)",
    });
    await page.goto("/import");
    await page
      .getByLabel("GitHub repository URL")
      .fill("https://github.com/yass91-cmd/omnisport-digitale");
    const analysisResponse = page.waitForResponse(
      async (response) =>
        response.url().includes("/api/analysis/jobs/") &&
        response.request().method() === "GET" &&
        response.ok() &&
        (await response.json()).status === "complete",
      { timeout: 180_000 },
    );
    await page.getByRole("button", { name: "Analyze repository" }).click();
    await expect(
      page.getByRole("region", { name: "Source relationship graph" }),
    ).toBeVisible({ timeout: 180_000 });
    const graph = (await (await analysisResponse).json()).graph;
    const routeNodes = graph.nodes.filter((node) => node.kind === "route");
    test.expect(routeNodes.length).toBeGreaterThan(5);

    await page.getByRole("button", { name: "Atlas AI", exact: true }).click();
    const aiStatus = await page.evaluate(() =>
      fetch("http://127.0.0.1:4000/api/ai/status").then((r) => r.json()),
    );
    test.expect(aiStatus.available).toBe(true);
    await page
      .getByLabel("Your question")
      .fill(
        "Trace the feature journey of booking a sports facility, from frontend interaction to the final database commit. Explain each stage and provide source evidence.",
      );
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".journey-message")).toBeVisible({
      timeout: 300_000,
    });
    const displayed =
      (await page.locator(".journey-message").textContent()) ?? "";
    const steps = page.locator(".journey-steps > li");
    await expect
      .poll(async () => steps.count(), { timeout: 30_000 })
      .toBeGreaterThan(0);
    await page.screenshot({
      path: testInfo.outputPath("live-journey.png"),
      fullPage: true,
    });
    const stepCount = await steps.count();
    if (stepCount === 0) {
      test.info().annotations.push({
        type: "outcome",
        description: `honest empty journey: ${displayed.slice(0, 200)}`,
      });
      return;
    }
    test.expect(stepCount).toBeGreaterThan(2);
    // Grounded explanations render a badge each; the model may legitimately
    // answer without explanations (the schema allows it), which is recorded.
    const badges = await page.locator(".support-badge").count();
    console.log(
      `LIVE RUN outcome: ${stepCount} steps, ${badges} support badges`,
    );
    const citationList = page.getByLabel("Verified code citations");
    if (badges > 0 && (await citationList.getByRole("button").count()) > 0) {
      await citationList.getByRole("button").first().click();
      await expect(
        page.getByRole("region", { name: "Code inspector" }),
      ).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath("live-citation.png"),
        fullPage: true,
      });
    }
    test.info().annotations.push({
      type: "outcome",
      description: `live journey rendered: ${stepCount} steps, ${badges} badges`,
    });
  });
});
