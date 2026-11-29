import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";

test("opening settings disposes the active graph without a container error", async ({
  page,
}) => {
  const graph = await readFile(
    path.join(process.cwd(), "apps/web/bench/sigma/graphs/omnisport.json"),
    "utf8",
  );
  await page.addInitScript((seed) => {
    sessionStorage.setItem("z1n_bench_graph", seed);
    sessionStorage.setItem(
      "z1n_bench_session",
      JSON.stringify({
        label: "fixture",
        origin: "local",
        files: [],
        skipped: 0,
        truncated: false,
      }),
    );
  }, graph);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error")
      console.log(`Browser error: ${message.text()}`);
  });
  await page.goto("/workspace?bench=1");
  await page.waitForFunction(() =>
    Boolean((window as unknown as { __z1nGraphApi?: unknown }).__z1nGraphApi),
  );
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings/, { timeout: 20000 });
  await page.waitForTimeout(500);
  expect(
    errors.filter((message) => message.includes("Container has no")),
  ).toEqual([]);
});

test("animation continues after layout and responds to its control", async ({
  page,
}) => {
  test.setTimeout(90000);
  const raw = await readFile(
    path.join(process.cwd(), "apps/web/bench/sigma/graphs/omnisport.json"),
    "utf8",
  );
  await page.addInitScript((graph) => {
    sessionStorage.setItem("z1n_bench_graph", graph);
    sessionStorage.setItem(
      "z1n_bench_session",
      JSON.stringify({
        label: "fixture",
        origin: "local",
        files: [],
        skipped: 0,
        truncated: false,
      }),
    );
    localStorage.setItem("z1n_graph_animations", "on");
  }, raw);
  await page.goto("/workspace?bench=1");
  await page.waitForFunction(() =>
    Boolean((window as unknown as { __z1nGraphApi?: unknown }).__z1nGraphApi),
  );
  await expect(page.getByText(/Laying out the graph/)).toBeVisible({
    timeout: 10000,
  });
  await expect(page.getByText(/Laying out the graph/)).toHaveCount(0, {
    timeout: 30000,
  });
  const position = () =>
    page.evaluate(() => {
      const api = (
        window as unknown as {
          __z1nGraphApi: {
            nodeIds: () => string[];
            nodeAttributes: (id: string) => { x: number; y: number };
          };
        }
      ).__z1nGraphApi;
      const p = api.nodeAttributes(api.nodeIds()[0]!);
      return { x: p.x, y: p.y };
    });
  const before = await position();
  await expect
    .poll(position, { timeout: 5000, intervals: [300] })
    .not.toEqual(before);
  const frames = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const start = performance.now();
        let count = 0;
        const tick = (time: number) => {
          count++;
          if (time - start >= 1200) resolve(count);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  console.log(`Animated graph frames over 1.2 seconds: ${frames}`);
  const toggle = page.getByLabel("Animations");
  await toggle.uncheck();
  const paused = await position();
  await page.waitForTimeout(500);
  expect(await position()).toEqual(paused);
  await toggle.check();
  await expect
    .poll(position, { timeout: 5000, intervals: [300] })
    .not.toEqual(paused);
  for (const name of [
    "Explorer",
    "Atlas AI",
    "Atlas AI",
    "Explorer",
    "Zoom in",
  ]) {
    const previous = await position();
    await page.getByRole("button", { name, exact: true }).click();
    await expect
      .poll(position, { timeout: 5000, intervals: [300] })
      .not.toEqual(previous);
  }
  const point = await page.evaluate(() => {
    const api = (
      window as unknown as {
        __z1nGraphApi: {
          nodeIds: () => string[];
          nodeAttributes: (id: string) => { kind: string };
          nodeViewportPosition: (id: string) => { x: number; y: number };
        };
      }
    ).__z1nGraphApi;
    const stage = document.querySelector("div.sigma-stage")!;
    const bounds = stage.getBoundingClientRect();
    for (const id of api.nodeIds()) {
      if (api.nodeAttributes(id).kind !== "file") continue;
      const p = api.nodeViewportPosition(id);
      const x = bounds.left + p.x,
        y = bounds.top + p.y;
      if (
        p.x < 20 ||
        p.y < 20 ||
        p.x > bounds.width - 20 ||
        p.y > bounds.height - 20
      )
        continue;
      if (stage.contains(document.elementFromPoint(x, y))) return { x, y };
    }
    return null;
  });
  expect(point).not.toBeNull();
  const beforeSelection = await position();
  await page.mouse.click(point!.x, point!.y);
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toBeVisible();
  await expect
    .poll(position, { timeout: 5000, intervals: [300] })
    .not.toEqual(beforeSelection);
});
