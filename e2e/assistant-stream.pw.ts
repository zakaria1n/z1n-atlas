import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";

test("assistant renders a streamed answer and can edit a previous question", async ({
  page,
}) => {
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
        files: [{ path: "app.ts", content: "export const x = 1;", size: 19 }],
        skipped: 0,
        truncated: false,
      }),
    );
    localStorage.setItem("z1n_graph_animations", "off");
  }, raw);
  const headers = {
    "access-control-allow-origin": "http://localhost:3000",
    "access-control-allow-methods": "POST, GET, OPTIONS",
    "access-control-allow-headers": "content-type, accept",
  };
  await page.route("**/api/ai/status", (route) =>
    route.fulfill({
      status: 200,
      headers,
      json: { available: true, provider: "mock", model: "mock" },
    }),
  );
  await page.route("**/api/chat", (route) =>
    route.fulfill({
      status: 200,
      headers: { ...headers, "content-type": "text/event-stream" },
      body: 'event: draft\ndata: {"text":"Working on it"}\n\nevent: answer\ndata: {"message":"Hello there!","claims":[],"uncertainties":[]}\n\n',
    }),
  );
  await page.goto("/workspace?bench=1");
  await page.getByRole("button", { name: "Atlas AI", exact: true }).click();
  const input = page.getByRole("textbox", { name: "Your question" });
  await input.fill("Hello");
  await input.press("Enter");
  await expect(page.getByText("Hello there!")).toBeVisible();
  await page
    .getByRole("button", { name: "Edit message and discard later messages" })
    .click();
  await expect(input).toHaveValue("Hello");
  await expect(page.getByText("Hello there!")).toBeVisible();
  await page.getByRole("button", { name: "Cancel edit" }).click();
  await expect(page.getByText("Hello there!")).toBeVisible();
});
