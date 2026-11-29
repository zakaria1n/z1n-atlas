import type { ChatAnswer, CodeGraph } from "@z1n/contracts";

export function EvidenceMap({
  answer,
  graph,
  onOpen,
}: {
  answer: ChatAnswer;
  graph: CodeGraph;
  onOpen: (path: string, line: number) => void;
}) {
  const ids = new Set(
    answer.claims.flatMap((claim) =>
      claim.citations.flatMap((citation) =>
        citation.relationship ? [citation.relationship.edgeId] : [],
      ),
    ),
  );
  const edges = graph.edges.filter((edge) => ids.has(edge.id)).slice(0, 8);
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const rows = edges.flatMap((edge) => {
    const from = nodes.get(edge.source),
      to = nodes.get(edge.target);
    return from && to ? [{ edge, from, to }] : [];
  });
  if (!rows.length) return null;
  return (
    <details className="assistant-evidence-map">
      <summary>View cited relationships</summary>
      <p>Static relationships; not a runtime trace.</p>
      {rows.map(({ edge, from, to }) => (
        <div className="assistant-evidence-edge" key={edge.id}>
          <button
            type="button"
            onClick={() => onOpen(from.path, from.startLine ?? 1)}
          >
            {from.name ?? from.path}
          </button>
          <span>
            ↓ {edge.kind} · {edge.confidence}
          </span>
          <button
            type="button"
            onClick={() => onOpen(to.path, to.startLine ?? 1)}
          >
            {to.name ?? to.path}
          </button>
        </div>
      ))}
    </details>
  );
}
