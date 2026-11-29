import type { CodeGraph, Journey } from "@z1n/contracts";

type Props = {
  journey: Journey;
  graph: CodeGraph;
  goal: string;
  onOpenCitation: (path: string, line: number) => void;
  onShowJourney: (journey: Journey) => void;
  onCopy: (text: string) => void;
};
export function JourneyMessage({
  journey,
  graph,
  goal,
  onOpenCitation,
  onShowJourney,
  onCopy,
}: Props) {
  return (
    <article className="assistant-message journey-message">
      <strong>Feature journey</strong>
      <p>{goal}</p>
      <p>
        {journey.mode === "ai"
          ? "AI-guided, based on analyzed source relationships."
          : "Static path based on analyzed relationships."}{" "}
        Static analysis does not establish runtime execution.
      </p>
      {journey.nodeIds.length > 0 && (
        <ol className="journey-steps">
          {journey.nodeIds.map((id, index) => {
            const node = graph.nodes.find((item) => item.id === id);
            if (!node) return null;
            const edge = index
              ? graph.edges.find(
                  (item) => item.id === journey.edgeIds[index - 1],
                )
              : undefined;
            const explanation = journey.explanations?.find(
              (item) => item.nodeId === id,
            );
            return (
              <li key={id}>
                <button
                  type="button"
                  className="text-link citation-button"
                  onClick={() => onOpenCitation(node.path, node.startLine ?? 1)}
                >
                  {node.name ?? node.path} · {node.path}:{node.startLine ?? 1}
                </button>
                {edge && (
                  <span>
                    {" "}
                    · {edge.kind} ({edge.confidence})
                  </span>
                )}
                {edge &&
                  [edge.evidenceId, ...(edge.supportingEvidenceIds ?? [])]
                    .map((id) => graph.evidence.find((item) => item.id === id))
                    .filter((item) => item !== undefined)
                    .map((proof) => (
                      <button
                        key={proof.id}
                        type="button"
                        className="text-link citation-button"
                        onClick={() =>
                          onOpenCitation(proof.filePath, proof.startLine)
                        }
                      >
                        {proof.filePath}:{proof.startLine}
                      </button>
                    ))}
                {explanation && (
                  <p>
                    {explanation.text}{" "}
                    {explanation.support && (
                      <small
                        className={`support-badge support-${explanation.support.level}`}
                      >
                        {explanation.support.level === "source"
                          ? "source-backed"
                          : `${explanation.support.level}-backed`}{" "}
                        {explanation.support.note}
                      </small>
                    )}
                    {!explanation.support && (
                      <small>
                        Unverified interpretation; inspect the source.
                      </small>
                    )}
                  </p>
                )}
                {(explanation?.support?.sourceRefs ?? []).length > 0 && (
                  <div aria-label="Verified code citations">
                    {(explanation?.support?.sourceRefs ?? []).map((ref) => (
                      <button
                        type="button"
                        className="text-link citation-button"
                        key={`${ref.path}:${ref.startLine}`}
                        onClick={() => onOpenCitation(ref.path, ref.startLine)}
                      >
                        {ref.path}:{ref.startLine}
                      </button>
                    ))}
                  </div>
                )}
                {(journey.relatedOperations ?? []).some(
                  (item) => item.ownerId === id,
                ) && (
                  <section aria-label="Related database operations">
                    <p>
                      Related source operations may be conditional; source order
                      does not prove execution order.
                    </p>
                    {(journey.relatedOperations ?? [])
                      .filter((item) => item.ownerId === id)
                      .map((item) => {
                        const operation = graph.nodes.find(
                          (candidate) => candidate.id === item.nodeId,
                        );
                        const relation = graph.edges.find(
                          (candidate) => candidate.id === item.edgeId,
                        );
                        const evidence = graph.evidence.find(
                          (candidate) => candidate.id === relation?.evidenceId,
                        );
                        if (!operation || !relation || !evidence) return null;
                        return (
                          <p key={item.edgeId}>
                            Related operation:{" "}
                            <button
                              type="button"
                              className="text-link citation-button"
                              onClick={() =>
                                onOpenCitation(
                                  evidence.filePath,
                                  evidence.startLine,
                                )
                              }
                            >
                              {operation.name ?? operation.path} ·{" "}
                              {evidence.filePath}:{evidence.startLine}
                            </button>{" "}
                            ({relation.confidence}; may be conditional)
                          </p>
                        );
                      })}
                  </section>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <button
        type="button"
        className="assistant-clear"
        onClick={() =>
          onCopy(
            [
              goal,
              ...journey.nodeIds.map((id) => {
                const node = graph.nodes.find((item) => item.id === id);
                const explanation = journey.explanations?.find(
                  (item) => item.nodeId === id,
                );
                return `${node?.name ?? node?.path ?? id} (${node?.path ?? id}:${node?.startLine ?? 1}) ${explanation?.text ?? ""}`;
              }),
              ...journey.uncertainties,
            ].join("\n"),
          )
        }
      >
        Copy journey
      </button>
      {journey.uncertainties.length > 0 && (
        <>
          <strong>Limitations</strong>
          <ul>
            {journey.uncertainties.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </>
      )}
      {journey.nodeIds.length > 0 && (
        <button
          type="button"
          className="secondary"
          onClick={() => onShowJourney(journey)}
        >
          View journey in graph
        </button>
      )}
    </article>
  );
}
