import { expect, test } from "@playwright/test";
const files: Record<string, string> = {
  "ui.tsx":
    "import {createUser} from './client'; export function Form(){ return createUser(); }",
  "client.ts":
    "export function createUser(){ return fetch('/api/users',{method:'POST'}); }",
  "server.ts":
    "import express from 'express'; import {router} from './routes'; const app=express(); app.use('/api',router);",
  "routes.ts":
    "import {Router} from 'express'; import {create} from './controller'; export const router=Router(); router.post('/users',create);",
  "controller.ts":
    "import {save} from './service'; export function create(){ return save(); }",
  "service.ts":
    "import {insert} from './repo'; export function save(){ return insert(); }",
  "repo.ts":
    "import {db} from './db'; export function insert(){return db.user.create({data:{name:'A'}});}",
  "db.ts":
    "import {PrismaClient} from '@prisma/client'; export const db = new PrismaClient();",
};
test("imports local source, analyzes a real graph, follows a journey and opens a chat citation", async ({
  page,
}) => {
  // The real analysis round trip plus the WebGL layout refinement need more
  // than the global 60s budget.
  test.setTimeout(150_000);
  await page.addInitScript((fixture) => {
    Object.defineProperty(window, "showDirectoryPicker", {
      configurable: true,
      value: async () => ({
        kind: "directory",
        name: "fixture",
        async *values() {
          yield {
            kind: "directory",
            name: "src",
            async *values() {
              for (const [name, content] of Object.entries(fixture))
                yield {
                  kind: "file",
                  name,
                  getFile: async () => new File([content], name),
                };
            },
          };
        },
      }),
    });
  }, files);
  const cors = {
    "access-control-allow-origin": "http://localhost:3000",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
  await page.route("**/api/providers/models", (route) =>
    route.fulfill({
      status: 200,
      headers: cors,
      json: {
        models: [{ id: "demo", label: "Demo", compatibility: "candidate" }],
        partial: false,
        notice: "Mock provider",
      },
    }),
  );
  await page.route("**/api/chat", (route) =>
    route.fulfill({
      status: 200,
      headers: cors,
      json: {
        claims: [
          {
            text: "The form calls createUser.",
            citations: [
              {
                id: "fixture",
                filePath: "src/ui.tsx",
                startLine: 1,
                endLine: 1,
                snippet: "return createUser();",
              },
            ],
          },
        ],
        uncertainties: [],
      },
    }),
  );
  // The AI-guided journey is answered by a mock that only uses identifiers
  // of the real analyzed graph; static requests go to the real backend.
  const analysis = {
    graph: undefined as
      | {
          nodes: { id: string; name?: string }[];
          edges: { id: string; source: string; target: string; kind: string }[];
        }
      | undefined,
  };
  await page.route("**/api/journeys", async (route) => {
    const payload = route.request().postDataJSON() as {
      ai?: unknown;
      analysisId?: string;
    };
    if (!payload.ai) return route.continue();
    const form = analysis.graph!.nodes.find((node) => node.name === "Form")!;
    const link = analysis.graph!.edges.find(
      (edge) => edge.source === form.id && edge.kind === "calls",
    )!;
    const callee = analysis.graph!.nodes.find(
      (node) => node.id === link.target,
    )!;
    return route.fulfill({
      status: 200,
      headers: cors,
      json: {
        mode: "ai",
        nodeIds: [form.id, callee.id],
        edgeIds: [link.id],
        uncertainties: [
          "Mocked answer: a selected path is never a verified runtime trace.",
        ],
        explanations: [
          {
            nodeId: form.id,
            text: "The form the user submits.",
            support: {
              level: "source",
              sourceRefs: [
                {
                  path: form.path,
                  startLine: 1,
                  endLine: 1,
                  fragment: "return createUser();",
                },
              ],
            },
          },
          {
            nodeId: callee.id,
            text: "Sends the request, verified at runtime as a confirmed call.",
            support: {
              level: "relationship",
              edgeIds: [link.id],
              note: "Static analysis only; the call edge is not a runtime trace.",
            },
          },
        ],
      },
    });
  });
  await page.goto("/settings");
  await page.getByLabel("API key").fill("synthetic-key");
  await page.getByRole("button", { name: "Retrieve models" }).click();
  await page.getByLabel("Model", { exact: true }).selectOption("demo");
  // One-time scoped authorization: source excerpts may leave to the provider.
  await page.getByLabel(/Authorize source sharing/).check();
  await page.getByRole("link", { name: "Explore", exact: true }).click();
  const analysisResponse = page.waitForResponse(
    async (response) =>
      response.url().includes("/api/analysis/jobs/") &&
      response.request().method() === "GET" &&
      response.ok() &&
      (await response.json()).status === "complete",
  );
  await page.getByRole("button", { name: "Choose local folder" }).click();
  await expect(page).toHaveURL(/\/workspace/);
  await expect(
    page.getByRole("dialog", { name: "Analyze selected files" }),
  ).not.toBeVisible();
  const analysisJson = await (await analysisResponse).json();
  const analysisId = analysisJson.graph.analysisId as string;
  analysis.graph = analysisJson.graph;
  expect(analysisId).toBeTruthy();
  await expect(
    page.getByRole("region", { name: "Source relationship graph" }),
  ).toBeVisible();
  await expect(page.getByLabel("Scope", { exact: true })).toHaveValue("files");
  await page.getByRole("button", { name: "Atlas AI", exact: true }).click();
  await page
    .getByLabel("Your question")
    .fill("Show a feature journey for user registration");
  const journeyRequest = page.waitForRequest(
    (request) =>
      request.url().endsWith("/api/journeys") && request.method() === "POST",
  );
  await page.getByRole("button", { name: "Send message" }).click();
  const journeyPayload = (await journeyRequest).postDataJSON();
  expect(journeyPayload.analysisId).toBe(analysisId);
  expect(journeyPayload.ai.model).toBe("demo");
  await expect(page.getByText("The form the user submits.")).toBeVisible();
  await expect(page.locator(".support-badge.support-source")).toBeVisible();
  await expect(
    page.locator(".support-badge.support-relationship"),
  ).toBeVisible();
  await expect(
    page.getByText(
      /Static analysis only; the call edge is not a runtime trace/,
    ),
  ).toBeVisible();
  await page
    .getByLabel("Verified code citations")
    .getByRole("button", { name: /src\/ui\.tsx:1/ })
    .click();
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toContainText("src/ui.tsx");
  await page.getByRole("button", { name: "Close source viewer" }).click();
  await expect(page.locator(".journey-steps > li")).toHaveCount(2);
  await page.getByRole("button", { name: "View journey in graph" }).click();
  await expect(page.getByLabel("Scope", { exact: true })).toHaveValue(
    "journey",
  );
  await page.unroute("**/api/journeys");
  await page.route("**/api/journeys", async (route) => {
    const payload = route.request().postDataJSON() as { ai?: unknown };
    if (!payload.ai) return route.continue();
    const owner = analysis.graph!.nodes.find((node) => node.name === "insert")!;
    const operation = analysis.graph!.edges.find(
      (edge) => edge.source === owner.id && edge.kind === "database-access",
    )!;
    return route.fulfill({
      status: 200,
      headers: cors,
      json: {
        mode: "ai",
        nodeIds: [owner.id],
        edgeIds: [],
        relatedOperations: [
          { ownerId: owner.id, nodeId: operation.target, edgeId: operation.id },
        ],
        uncertainties: ["Partial path: execution is not established."],
        explanations: [
          {
            nodeId: owner.id,
            text: "The repository contains a database operation.",
          },
        ],
      },
    });
  });
  await page
    .getByLabel("Your question")
    .fill("Show a feature journey for saving data");
  await page.getByRole("button", { name: "Send message" }).click();
  const related = page.getByRole("region", {
    name: "Related database operations",
  });
  await expect(related).toBeVisible();
  await expect(
    page.getByText("Partial path: execution is not established."),
  ).toBeVisible();
  await related.getByRole("button").first().click();
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toContainText("src/repo.ts");
  await page.getByRole("button", { name: "Close source viewer" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  // Static exploration remains available through the backend without AI.
  const staticResponse = await page.request.post(
    "http://127.0.0.1:4000/api/journeys",
    {
      headers: { origin: "http://localhost:3000" },
      data: {
        goal: "user registration",
        origin: "local",
        consent: true,
        analysisId,
        files: Object.entries(files).map(([name, content]) => ({
          path: `src/${name}`,
          content,
        })),
      },
    },
  );
  expect(staticResponse.ok()).toBeTruthy();
  const staticJourney = await staticResponse.json();
  expect(staticJourney.mode).toBe("static");
  expect(staticJourney.nodeIds.length).toBeGreaterThan(1);
  expect(staticJourney.edgeIds.length).toBe(staticJourney.nodeIds.length - 1);
  await page.getByLabel("Your question").fill("Where is the form?");
  const chatRequest = page.waitForRequest(
    (request) =>
      request.url().endsWith("/api/chat") && request.method() === "POST",
  );
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  expect((await chatRequest).postDataJSON().analysisId).toBe(analysisId);
  await expect(page.getByText("The form calls createUser.")).toBeVisible();
  await page
    .getByRole("complementary", { name: "Atlas AI" })
    .locator(".assistant-message")
    .last()
    .getByRole("button", { name: "src/ui.tsx:1", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Code inspector" }),
  ).toContainText("src/ui.tsx");
  await page.keyboard.press("Escape");
});
