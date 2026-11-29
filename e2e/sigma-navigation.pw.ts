import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";

test("keeps the selected relationship in view while navigating the graph", async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  const raw = await readFile(
    path.join(process.cwd(), "apps/web/bench/sigma/graphs/omnisport.json"),
    "utf8",
  );
  const graph = JSON.parse(raw) as {
    nodes: { id: string; kind?: string }[];
    edges: { source: string; target: string }[];
  };
  const files = new Set(
    graph.nodes
      .filter((node) => !node.kind || node.kind === "file")
      .map((node) => node.id),
  );
  const edge = graph.edges.find(
    (item) => files.has(item.source) && files.has(item.target),
  );
  expect(edge).toBeDefined();
  await page.addInitScript(
    ({ raw }) => {
      sessionStorage.setItem("z1n_bench_graph", raw);
      sessionStorage.setItem(
        "z1n_bench_session",
        JSON.stringify({
          label: "OmniSport",
          origin: "local",
          files: [],
          skipped: 0,
          truncated: false,
        }),
      );
    },
    { raw },
  );
  await page.goto("/workspace?bench=1");
  await page.waitForFunction(() =>
    Boolean((window as unknown as { __z1nGraphApi?: unknown }).__z1nGraphApi),
  );
  await expect(page.getByText(/Laying out the graph/)).toHaveCount(0, {
    timeout: 30000,
  });
  await page.waitForFunction(() => {
    const api = (window as { __z1nGraphApi?: { edgeIds?: () => string[] } })
      .__z1nGraphApi;
    return Boolean(api?.edgeIds?.().length);
  });
  await page.evaluate(() => {
    const api = (
      window as unknown as {
        __z1nGraphApi: {
          edgeIds: () => string[];
          selectEdge: (id: string) => void;
        };
      }
    ).__z1nGraphApi;
    api.selectEdge(api.edgeIds()[0]!);
  });
  await expect
    .poll(
      async () =>
        page.evaluate((id) => {
          const api = (
            window as unknown as {
              __z1nGraphApi: {
                nodeViewportPosition: (id: string) => { x: number; y: number };
              };
            }
          ).__z1nGraphApi;
          const stage = document.querySelector(".sigma-stage")!;
          const p = api.nodeViewportPosition(id);
          return (
            p.x >= 0 &&
            p.y >= 0 &&
            p.x <= stage.clientWidth &&
            p.y <= stage.clientHeight
          );
        }, edge!.source),
      { timeout: 8000 },
    )
    .toBe(true);
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Zoom out" }).click();
  const stage = page.locator("div.sigma-stage");
  const box = await stage.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width * 0.75, box!.y + box!.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(
    box!.x + box!.width * 0.75 + 25,
    box!.y + box!.height * 0.6 + 15,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect(stage.locator("canvas").first()).toBeVisible();
  await expect
    .poll(async () =>
      page.evaluate((id) => {
        const api = (
          window as unknown as {
            __z1nGraphApi: {
              nodeViewportPosition: (id: string) => { x: number; y: number };
            };
          }
        ).__z1nGraphApi;
        const graph = document.querySelector(".sigma-stage")!;
        const position = api.nodeViewportPosition(id);
        return (
          position.x >= 0 &&
          position.y >= 0 &&
          position.x <= graph.clientWidth &&
          position.y <= graph.clientHeight
        );
      }, edge!.source),
    )
    .toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("graph-after-navigation.png"),
  });
});
