"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { CodeGraph, GraphEdge, GraphNode, Journey } from "@z1n/contracts";
import { ReactFlowGraph } from "./renderer/react-flow-graph";
import { SigmaGraph, type ViewportApi } from "./renderer/sigma-graph";
import { webglAvailable } from "./renderer/webgl";

export type GraphScope = "files" | "all" | "journey";

type Props = {
  graph: CodeGraph;
  scope: GraphScope;
  journey: Journey | null;
  edgeFilter: string;
  selectedEdgeId: string | null;
  focus: { nodeId: string; nonce: number } | null;
  searchMatches: { ids: string[]; nonce: number } | null;
  apiRef: RefObject<ViewportApi | null>;
  onNodeSelect: (node: GraphNode) => void;
  onEdgeSelect: (edge: GraphEdge) => void;
  onStageSelect: () => void;
  onLayoutRunning: (running: boolean) => void;
  animations: boolean;
};

/**
 * Renderer dispatcher for the workspace graph. The Feature Journey scope
 * keeps the focused React Flow diagram; the repository-wide scopes render
 * with Sigma.js and fall back to a disclosed bounded React Flow subset when
 * WebGL is unavailable, initialization fails, or the context is lost.
 */
export function GraphViewport({
  graph,
  scope,
  journey,
  edgeFilter,
  selectedEdgeId,
  focus,
  searchMatches,
  apiRef,
  onNodeSelect,
  onEdgeSelect,
  onStageSelect,
  onLayoutRunning,
  animations,
}: Props) {
  const [capability, setCapability] = useState<
    "pending" | "available" | "unavailable"
  >("pending");
  const [subset, setSubset] = useState<{ shown: number; total: number } | null>(
    null,
  );
  const sigmaApi = useRef<ViewportApi | null>(null);
  const flowApi = useRef<ViewportApi | null>(null);
  useEffect(() => {
    const current = () =>
      scope === "journey" || capability === "unavailable"
        ? flowApi.current
        : sigmaApi.current;
    apiRef.current = {
      zoomIn: () => current()?.zoomIn(),
      zoomOut: () => current()?.zoomOut(),
      resetView: () => current()?.resetView(),
      focusNode: (id) => current()?.focusNode(id),
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, scope, capability]);
  useEffect(() => {
    // Microtask probe: requestAnimationFrame defers in a background tab and
    // would leave the workspace stuck on the preparing notice.
    queueMicrotask(() =>
      setCapability(webglAvailable() ? "available" : "unavailable"),
    );
  }, []);
  const onUnavailable = useCallback(() => setCapability("unavailable"), []);
  const onSubset = useCallback(
    (value: { shown: number; total: number } | null) => setSubset(value),
    [],
  );

  if (scope === "journey" && capability !== "available")
    return (
      <>
        <div className="graph-stage" data-renderer="react-flow">
          <ReactFlowGraph
            graph={graph}
            mode="journey"
            journey={journey}
            edgeFilter={edgeFilter}
            selectedEdgeId={selectedEdgeId}
            onNodeSelect={onNodeSelect}
            onEdgeSelect={onEdgeSelect}
            onStageSelect={onStageSelect}
            onSubset={() => {}}
            apiRef={flowApi}
          />
        </div>
        <p className="graph-status" role="status">
          The journey scope renders the focused React Flow diagram; the full
          repository graph uses the Sigma renderer.
        </p>
      </>
    );

  if (capability === "unavailable")
    return (
      <>
        <div className="graph-stage" data-renderer="react-flow">
          <ReactFlowGraph
            graph={graph}
            mode="fallback"
            journey={journey}
            edgeFilter={edgeFilter}
            selectedEdgeId={selectedEdgeId}
            onNodeSelect={onNodeSelect}
            onEdgeSelect={onEdgeSelect}
            onStageSelect={onStageSelect}
            onSubset={onSubset}
            apiRef={flowApi}
          />
        </div>
        <p className="graph-status" role="status">
          WebGL is unavailable, so the graph renders as a bounded subset
          {subset
            ? `: ${subset.shown} of ${subset.total} analyzed elements.`
            : "."}{" "}
          Source inspection, AI Chat and Feature Journey remain fully available.
        </p>
      </>
    );

  if (capability === "pending")
    return (
      <p className="graph-status" role="status">
        Preparing the graph renderer…
      </p>
    );

  return (
    <>
      <div
        className="graph-stage"
        data-renderer="sigma"
        aria-hidden={scope === "journey"}
        style={{
          visibility: scope === "journey" ? "hidden" : "visible",
          pointerEvents: scope === "journey" ? "none" : undefined,
        }}
      >
        <SigmaGraph
          graph={graph}
          scope={scope === "journey" ? "files" : scope}
          journey={journey}
          edgeFilter={edgeFilter}
          selectedEdgeId={selectedEdgeId}
          focus={focus}
          searchMatches={searchMatches}
          apiRef={sigmaApi}
          onNodeSelect={onNodeSelect}
          onEdgeSelect={onEdgeSelect}
          onStageSelect={onStageSelect}
          onUnavailable={onUnavailable}
          onLayoutRunning={onLayoutRunning}
          animations={animations && scope !== "journey"}
        />
      </div>
      {scope === "journey" && (
        <div className="graph-stage" data-renderer="react-flow">
          <ReactFlowGraph
            graph={graph}
            mode="journey"
            journey={journey}
            edgeFilter={edgeFilter}
            selectedEdgeId={selectedEdgeId}
            onNodeSelect={onNodeSelect}
            onEdgeSelect={onEdgeSelect}
            onStageSelect={onStageSelect}
            onSubset={onSubset}
            apiRef={flowApi}
          />
        </div>
      )}
    </>
  );
}
