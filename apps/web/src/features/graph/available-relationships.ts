import type { CodeGraph, Journey } from "@z1n/contracts";
import type { GraphScope } from "./graph-viewport";

export function resolveRelationshipFilter(
  filter: string,
  available: [string, number][],
) {
  return filter === "all" || available.some(([kind]) => kind === filter)
    ? filter
    : "all";
}

export function availableRelationships(
  graph: CodeGraph,
  scope: GraphScope,
  journey: Journey | null,
) {
  const files = new Set(
    graph.nodes
      .filter((node) => !node.kind || node.kind === "file")
      .map((node) => node.id),
  );
  const journeyEdges = new Set(journey?.edgeIds ?? []);
  const counts = new Map<string, number>();
  for (const edge of graph.edges) {
    if (
      scope === "files" &&
      (!files.has(edge.source) || !files.has(edge.target))
    )
      continue;
    if (scope === "journey" && !journeyEdges.has(edge.id)) continue;
    counts.set(edge.kind, (counts.get(edge.kind) ?? 0) + 1);
  }
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
}
