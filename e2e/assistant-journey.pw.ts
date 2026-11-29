import { readFile } from "node:fs/promises";
import path from "node:path";
import { test, expect } from "@playwright/test";

test("routes a journey through Atlas AI and reuses it for follow-up", async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  const raw = await readFile(
    path.join(process.cwd(), "apps/web/bench/sigma/graphs/omnisport.json"),
    "utf8",
  );
  const graph = JSON.parse(raw) as {
    nodes: { id: string; path: string; name?: string; startLine?: number }[];
  };
  const node = graph.nodes[0]!;
  const content = "export const example = 1;";
  const session = JSON.stringify({
    label: "fixture",
    origin: "local",
    files: [{ path: node.path, content, size: content.length }],
    skipped: 0,
    truncated: false,
  });
  await page.addInitScript(
    ({ raw, session }) => {
      sessionStorage.setItem("z1n_bench_graph", raw);
      sessionStorage.setItem("z1n_bench_session", session);
      localStorage.setItem("z1n_graph_animations", "off");
    },
    { raw, session },
  );
  const headers = {
    "access-control-allow-origin": "http://localhost:3000",
    "access-control-allow-methods": "POST, GET, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
  await page.route("**/api/ai/status", (route) =>
    route.fulfill({
      status: 200,
      headers,
      json: { available: true, provider: "mock", model: "mock" },
    }),
  );
  let count = 0;
  await page.route("**/api/journeys", (route) => {
    count++;
    return route.fulfill({
      status: 200,
      headers,
      json: {
        mode: "ai",
        nodeIds: [node.id],
        edgeIds: [],
        uncertainties: ["Static analysis does not prove execution."],
        explanations: [
          { nodeId: node.id, text: "This is the selected source." },
        ],
      },
    });
  });
  await page.goto("/workspace?bench=1");
  await expect(
    page.getByRole("region", { name: "Source relationship graph" }),
  ).toBeVisible();
  await page.waitForFunction(() =>
    Boolean((window as unknown as { __z1nGraphApi?: unknown }).__z1nGraphApi),
  );
  await expect(page.getByText(/Laying out the graph/)).toHaveCount(0, {
    timeout: 30000,
  });
  const camera = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          __z1nGraphApi: {
            cameraState: () => { x: number; y: number; ratio: number };
          };
        }
      ).__z1nGraphApi.cameraState(),
    );
  const original = await camera();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect
    .poll(async () => (await camera()).ratio)
    .not.toBe(original.ratio);
  await page.waitForTimeout(500);
  const zoomed = await camera();
  const scope = page.getByLabel("Scope", { exact: true });
  const relations = page.getByLabel("Relations", { exact: true });
  await scope.selectOption("all");
  await expect(relations.locator('option[value="calls"]')).toHaveCount(1);
  await relations.selectOption("calls");
  await scope.selectOption("files");
  await expect(relations).toHaveValue("all");
  await page.getByRole("button", { name: "Atlas AI", exact: true }).click();
  const input = page.getByLabel("Your question");
  await expect(input).toBeVisible();
  await input.fill("First line");
  await input.press("Shift+Enter");
  await input.pressSequentially("Second line");
  await expect(input).toHaveValue("First line\nSecond line");
  await input.fill("Show the feature journey for booking");
  await input.press("Enter");
  await expect(page.getByText("This is the selected source.")).toBeVisible();
  expect(count).toBe(1);
  await page.getByRole("button", { name: "View journey in graph" }).click();
  await expect(page.getByLabel("Scope", { exact: true })).toHaveValue(
    "journey",
  );
  await page.getByLabel("Scope", { exact: true }).selectOption("files");
  await expect
    .poll(async () => (await camera()).ratio)
    .toBeCloseTo(zoomed.ratio, 3);
  await page.getByLabel("Scope", { exact: true }).selectOption("journey");
  if (testInfo.project.name === "mobile")
    await page.getByRole("button", { name: "Atlas AI", exact: true }).click();
  await input.fill("Explain step one of this journey");
  await input.press("Enter");
  await expect(page.getByText(/Support not established/)).toBeVisible();
  expect(count).toBe(1);
  await page
    .getByRole("button", {
      name: new RegExp(node.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    })
    .first()
    .click();
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toContainText(node.path);
});
