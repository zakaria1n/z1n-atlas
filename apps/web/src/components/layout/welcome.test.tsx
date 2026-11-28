import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Welcome } from "./welcome";

describe("welcome screen", () => {
  it("provides a real path to import and accurately states availability", () => {
    const html = renderToStaticMarkup(<Welcome />);
    expect(html).toContain('href="/import"');
    expect(html).toContain("local projects");
    expect(html).toContain("<main");
    expect(html).toContain("Begin with the files.");
    expect(html).toContain("Trace a feature across layers.");
    expect(html).toContain("Ask. Inspect. Understand.");
  });
});
