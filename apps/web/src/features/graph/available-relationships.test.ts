import { describe, expect, it } from "vitest";
import type { CodeGraph, Journey } from "@z1n/contracts";
import {
  availableRelationships,
  resolveRelationshipFilter,
} from "./available-relationships";
const graph = {
  nodes: [
    { id: "a", kind: "file" },
    { id: "b", kind: "file" },
    { id: "c", kind: "function" },
  ],
  edges: [
    { id: "e1", source: "a", target: "b", kind: "imports" },
    { id: "e2", source: "c", target: "b", kind: "calls" },
  ],
} as unknown as CodeGraph;
describe("scoped graph relationships", () => {
  it("returns only relationships in scope, independent of selected filter", () => {
    expect(availableRelationships(graph, "files", null)).toEqual([
      ["imports", 1],
    ]);
    expect(availableRelationships(graph, "all", null)).toEqual([
      ["calls", 1],
      ["imports", 1],
    ]);
    expect(
      availableRelationships(graph, "journey", { edgeIds: ["e2"] } as Journey),
    ).toEqual([["calls", 1]]);
  });
  it("falls back to all when the selected relationship is unavailable", () => {
    expect(resolveRelationshipFilter("calls", [["imports", 1]])).toBe("all");
    expect(resolveRelationshipFilter("imports", [["imports", 1]])).toBe(
      "imports",
    );
  });
});
