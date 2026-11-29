import { describe, expect, it, vi } from "vitest";
import Graph from "graphology";
import { createGraphMotion } from "./graph-motion";
import type { GraphologyGraph } from "./adapter";

describe("graph motion", () => {
  it("moves around stable positions, pauses, resumes and cleans up", () => {
    const graph = new Graph() as GraphologyGraph;
    graph.addNode("a", {
      x: 0,
      y: 0,
      size: 5,
      color: "#000",
      label: "a",
      kind: "file",
      path: "a",
    });
    graph.addNode("b", {
      x: 100,
      y: 100,
      size: 5,
      color: "#000",
      label: "b",
      kind: "file",
      path: "b",
    });
    let callback: FrameRequestCallback = () => {};
    const schedule = vi.fn((cb: FrameRequestCallback) => {
      callback = cb;
      return 1;
    });
    const cancel = vi.fn();
    const motion = createGraphMotion(graph, schedule, cancel);
    motion.setEnabled(true);
    callback(1000);
    const first = graph.getNodeAttribute("a", "x");
    callback(2000);
    expect(graph.getNodeAttribute("a", "x")).not.toBe(first);
    expect(Math.abs(graph.getNodeAttribute("a", "x"))).toBeLessThanOrEqual(0.4);
    motion.setEnabled(false);
    const stopped = graph.getNodeAttribute("a", "x");
    callback(3000);
    expect(graph.getNodeAttribute("a", "x")).toBe(stopped);
    motion.setEnabled(true);
    callback(4000);
    expect(graph.getNodeAttribute("a", "x")).not.toBe(stopped);
    motion.dispose();
    expect(cancel).toHaveBeenCalled();
    const disposed = graph.getNodeAttribute("a", "x");
    callback(5000);
    expect(graph.getNodeAttribute("a", "x")).toBe(disposed);
  });
});
