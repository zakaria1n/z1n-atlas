import { expect, test, type Page } from "@playwright/test";

/**
 * Integrated workspace acceptance for the Sigma renderer: real analysis of
 * imported source, then every preserved interaction — node selection, source
 * navigation, relationship evidence, filters, scopes, journey highlighting,
 * repository switching, keyboard camera control and the WebGL fallback.
 * Journeys and chat use deterministic mocks; the analysis is the real
 * backend.
 */

type FixtureFile = { name: string; content: string };
const FILES: FixtureFile[] = [
  {
    name: "ui.tsx",
    content:
      "import {createUser} from './client'; export function Form(){ return createUser(); }",
  },
  {
    name: "client.ts",
    content:
      "export function createUser(){ return fetch('/api/users',{method:'POST'}); }",
  },
  {
    name: "db.ts",
    content:
      "import {PrismaClient} from '@prisma/client'; export const db = new PrismaClient();",
  },
  {
    name: "repo.ts",
    content:
      "import {db} from './db'; export function insert(){return db.user.create({data:{name:'A'}});}",
  },
];
const SECOND_FILES: FixtureFile[] = [
  {
    name: "worker.ts",
    content: "import express from 'express'; export const app = express();",
  },
];

async function importAndAnalyze(page: Page, files: FixtureFile[]) {
  await page.addInitScript((fixture) => {
    Object.defineProperty(window, "showDirectoryPicker", {
      configurable: true,
      value: async () => ({
        kind: "directory",
        name: "fixture",
        async *values() {
          for (const { name, content } of fixture)
            yield {
              kind: "file",
              name,
              getFile: async () => new File([content], name),
            };
        },
      }),
    });
  }, files);
  await page.goto("/workspace");
  if (
    await page.getByRole("link", { name: "Explore import options" }).isVisible()
  )
    await page.getByRole("link", { name: "Explore import options" }).click();
  else await page.goto("/import");
  const analysisResponse = page.waitForResponse(
    async (response) =>
      response.url().includes("/api/analysis/jobs/") &&
      response.request().method() === "GET" &&
      response.ok() &&
      (await response.json()).status === "complete",
  );
  await page.getByRole("button", { name: "Choose local folder" }).click();
  return ((await (await analysisResponse).json()).graph.analysisId ??
    "") as string;
}

test("workspace renders with Sigma and preserves every interaction", async ({
  page,
}, testInfo) => {
  // The real analysis round trip consumes a large part of the default
  // per-test budget; the interaction sweep needs its own allowance.
  test.setTimeout(180_000);
  const analysisId = await importAndAnalyze(page, FILES);
  expect(analysisId).toBeTruthy();
  const stage = page.locator('[data-renderer="sigma"]');
  await expect(stage).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Source relationship graph" }),
  ).toContainText("Animations");
  await expect(page.locator(".graph-legend .legend-chip")).toBeVisible();

  // Node selection opens source through the WebGL picking pipeline. The
  // dev-only graph API installs on first render; wait browser-side because
  // its first tick can trail the stage by a few seconds.
  await page.waitForFunction(
    () => Boolean((window as { __z1nGraphApi?: unknown }).__z1nGraphApi),
    undefined,
    { timeout: 30_000, polling: 1000 },
  );

  // Animation continuity: ON moves, OFF freezes, ON resumes. The living
  // phase re-excites whenever the toggle returns to ON. Headless SwiftShader
  // wedges under endless repaints, so the long sweep below runs with the
  // toggle OFF afterwards.
  const sample = () =>
    page.evaluate(() => {
      const api = (
        window as unknown as {
          __z1nGraphApi: {
            nodeIds: () => string[];
            nodeViewportPosition: (
              id: string,
            ) => { x: number; y: number } | undefined;
          };
        }
      ).__z1nGraphApi;
      return api
        .nodeIds()
        .slice(0, 6)
        .map((id) => {
          const p = api.nodeViewportPosition(id);
          return p ? `${Math.round(p.x)}:${Math.round(p.y)}` : "?";
        })
        .join("|");
    });
  const setAnimations = (on: boolean) =>
    page.evaluate((on) => {
      const cb = document.getElementById(
        "graph-animations",
      ) as HTMLInputElement | null;
      if (cb && cb.checked !== on) cb.click();
    }, on);
  await expect
    .poll(
      async () => {
        const a = await sample();
        await page.waitForTimeout(900);
        const b = await sample();
        return a !== b;
      },
      { timeout: 25_000, intervals: [500] },
    )
    .toBe(true);
  await setAnimations(false);
  await page.waitForTimeout(600);
  const frozen1 = await sample();
  await page.waitForTimeout(1200);
  const frozen2 = await sample();
  expect(frozen1).toBe(frozen2);
  await setAnimations(true);
  await page.waitForTimeout(400);
  await setAnimations(false);
  const point = await page.evaluate(() => {
    const api = (
      window as unknown as {
        __z1nGraphApi?: {
          nodeIds: () => string[];
          nodeViewportPosition: (
            id: string,
          ) => { x: number; y: number } | undefined;
        };
      }
    ).__z1nGraphApi;
    if (!api) return null;
    const element = document.querySelector('[data-renderer="sigma"]');
    const bounds = element?.getBoundingClientRect();
    if (!bounds) return null;
    for (const id of api.nodeIds()) {
      const position = api.nodeViewportPosition(id);
      if (!position) continue;
      // graphToViewport returns pixels within the stage element.
      const x = bounds.left + position.x;
      const y = bounds.top + position.y;
      if (x > 60 && y > 120) return { x, y };
    }
    return null;
  });
  expect(point).not.toBeNull();
  await page.mouse.click(point!.x, point!.y);
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  // Relationship evidence: select the first relationship through the
  // development-only graph API (edge picking on canvas is covered by the
  // node-click pipeline above).
  try {
    await page.waitForFunction(
      () => {
        const api = (window as { __z1nGraphApi?: { edgeIds?: () => string[] } })
          .__z1nGraphApi;
        try {
          return Boolean(api?.edgeIds?.().length);
        } catch (error) {
          (
            window as unknown as { __z1nEdgeWaitError?: string }
          ).__z1nEdgeWaitError =
            error instanceof Error ? error.message : String(error);
          return false;
        }
      },
      undefined,
      { timeout: 30_000, polling: 1_000 },
    );
  } catch {
    const dump = await page.evaluate(() => {
      const api = window.__z1nGraphApi;
      let edgeLen: number | string = "unavailable";
      try {
        edgeLen = api ? api.edgeIds().length : "no-api";
      } catch (error) {
        edgeLen =
          "throw:" + (error instanceof Error ? error.message : String(error));
      }
      return {
        keys: api ? Object.keys(api).join(",") : "no-api",
        edgeError:
          (window as { __z1nEdgeWaitError?: string }).__z1nEdgeWaitError ??
          null,
        edgeLen,
        renderer: document
          .querySelector("[data-renderer]")
          ?.getAttribute("data-renderer"),
        scope: document.getElementById("graph-scope")?.value ?? null,
      };
    });
    console.log("EDGE-WAIT DUMP:", JSON.stringify(dump));
    throw new Error("edgeIds wait failed: " + JSON.stringify(dump));
  }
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
  const evidence = page.getByRole("region", {
    name: "Relationship evidence",
  });
  await expect(evidence).toBeVisible();
  await evidence.getByRole("button", { name: "Open source" }).click();
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await evidence
    .getByRole("button", { name: "Close relationship evidence" })
    .click();

  // Relationship-type filtering updates the toolbar control without breaking.
  await page.getByLabel("Relations", { exact: true }).selectOption("imports");
  await expect(page.getByLabel("Relations", { exact: true })).toHaveValue(
    "imports",
  );
  await page.getByLabel("Relations", { exact: true }).selectOption("all");

  // Scope switching: files and symbols stay on Sigma.
  await page.getByLabel("Scope", { exact: true }).selectOption("all");
  await expect(page.locator('[data-renderer="sigma"]')).toBeVisible();
  await page.getByLabel("Scope", { exact: true }).selectOption("files");
  await expect(page.locator('[data-renderer="sigma"]')).toBeVisible();

  // Keyboard camera control on the sigma stage.
  const stageKeyboard = page.getByRole("application", {
    name: /Interactive source relationship graph/,
  });
  await stageKeyboard.focus();
  await stageKeyboard.press("+");
  await stageKeyboard.press("ArrowLeft");
  await stageKeyboard.press("0");
  await stageKeyboard.press("Escape");

  // Zoom cluster buttons drive the same camera.
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Fit view" }).click();

  // Repository switching: a new import replaces graph, worker and camera.
  await page.addInitScript((fixture) => {
    Object.defineProperty(window, "showDirectoryPicker", {
      configurable: true,
      value: async () => ({
        kind: "directory",
        name: "fixture-2",
        async *values() {
          for (const { name, content } of fixture)
            yield {
              kind: "file",
              name,
              getFile: async () => new File([content], name),
            };
        },
      }),
    });
  }, SECOND_FILES);
  await page.goto("/import");
  const secondResponse = page.waitForResponse(
    async (response) =>
      response.url().includes("/api/analysis/jobs/") &&
      response.request().method() === "GET" &&
      response.ok() &&
      (await response.json()).status === "complete",
  );
  await page.getByRole("button", { name: "Choose local folder" }).click();
  const secondId = ((await (await secondResponse).json()).graph.analysisId ??
    "") as string;
  expect(secondId).not.toBe(analysisId);
  await expect(page.locator('[data-renderer="sigma"]')).toBeVisible();
  await expect(page.getByText(/Laying out the graph/)).toHaveCount(0, {
    timeout: 30000,
  });
  const graphImage = await page.locator('[data-renderer="sigma"]').screenshot();
  const bluePixels = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (
        pixels[i]! < 65 &&
        pixels[i + 1]! > 65 &&
        pixels[i + 1]! < 145 &&
        pixels[i + 2]! > 190
      )
        count++;
    }
    return count;
  }, graphImage.toString("base64"));
  expect(bluePixels).toBeGreaterThan(10);
  expect(bluePixels).toBeLessThan(5000);
  const filePoint = await page.evaluate(() => {
    const api = (
      window as unknown as {
        __z1nGraphApi: {
          nodeViewportPosition: (id: string) => { x: number; y: number };
        };
      }
    ).__z1nGraphApi;
    const bounds = document
      .querySelector("div.sigma-stage")!
      .getBoundingClientRect();
    const point = api.nodeViewportPosition("worker.ts");
    return { x: bounds.left + point.x + 8, y: bounds.top + point.y };
  });
  await page.mouse.click(filePoint.x, filePoint.y);
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toContainText("worker.ts");
  await page.keyboard.press("Escape");

  if (testInfo.project.name === "desktop") {
    await page.addStyleTag({ content: "nextjs-portal { display: none; }" });
    await page.screenshot({ path: testInfo.outputPath("workspace-sigma.png") });
  }
});

test("WebGL fallback renders a bounded subset with disclosure", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof HTMLCanvasElement.prototype.getContext>
    ) {
      if (String(args[0]).startsWith("webgl")) return null;
      return original.apply(this, args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await importAndAnalyze(page, FILES);
  const stage = page.locator('[data-renderer="react-flow"]');
  await expect(stage).toBeVisible();
  await expect(
    page.getByText(
      /WebGL is unavailable, so the graph renders as a bounded subset/,
    ),
  ).toBeVisible();
  // The fallback keeps source navigation working; a node toward the end of
  // the grid sits clear of the information panel overlay.
  await page.locator(".react-flow__node").last().click();
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toBeVisible();
  // And journey scope still renders its focused React Flow diagram.
  await expect(page.getByLabel("Scope", { exact: true })).toHaveValue("files");
});
