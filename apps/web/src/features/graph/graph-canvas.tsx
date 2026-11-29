"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Minus, Maximize2 } from "lucide-react";
import type { CodeGraph, GraphEdge, Journey } from "@z1n/contracts";
import { GraphViewport, type GraphScope } from "./graph-viewport";
import type { ViewportApi } from "./renderer/sigma-graph";
import { KIND_COLOR } from "./renderer/adapter";
import {
  availableRelationships,
  resolveRelationshipFilter,
} from "./available-relationships";

type Props = {
  graph: CodeGraph;
  onOpenFile: (path: string, line?: number) => void;
  journeyView?: { journey: Journey; nonce: number } | null;
};
const ANIMATIONS_KEY = "z1n_graph_animations";
const KIND_LABEL: Record<string, string> = {
  file: "Files",
  route: "Routes",
  entrypoint: "Entry points",
  "http-call": "HTTP calls",
  database: "Database",
  class: "Classes",
  function: "Functions",
  method: "Methods",
};

/** Stored preference wins; otherwise animations default on unless the user
 * prefers reduced motion. */
function initialAnimations(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const stored = window.localStorage.getItem(ANIMATIONS_KEY);
    if (stored === "on") return true;
    if (stored === "off") return false;
  } catch {
    /* Storage can be unavailable; fall through to the motion preference. */
  }
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function GraphCanvas({ graph, onOpenFile, journeyView }: Props) {
  const [filter, setFilter] = useState("all");
  const hasFiles = graph.nodes.some(
    (node) => !node.kind || node.kind === "file",
  );
  const hasOtherNodes = graph.nodes.some(
    (node) => node.kind && node.kind !== "file",
  );
  const [scope, setScope] = useState<GraphScope>(hasFiles ? "files" : "all");
  const viewportApi = useRef<ViewportApi | null>(null);
  const [layoutRunning, setLayoutRunning] = useState(false);
  const [selected, setSelected] = useState<GraphEdge | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  useEffect(() => {
    if (!journeyView || journeyView.journey.nodeIds.length === 0) return;
    const frame = requestAnimationFrame(() => {
      setJourney(journeyView.journey);
      setFilter("all");
      setScope("journey");
    });
    return () => cancelAnimationFrame(frame);
  }, [journeyView]);
  const [nodeQuery, setNodeQuery] = useState("");
  const [animations, setAnimations] = useState(initialAnimations);
  const toggleAnimations = useCallback((on: boolean) => {
    setAnimations(on);
    try {
      window.localStorage.setItem(ANIMATIONS_KEY, on ? "on" : "off");
    } catch {
      /* Preference persistence is best-effort. */
    }
  }, []);
  const byId = useMemo(
    () => new Map(graph.nodes.map((node) => [node.id, node])),
    [graph],
  );
  const available = useMemo(
    () => availableRelationships(graph, scope, journey),
    [graph, scope, journey],
  );
  const effectiveFilter = resolveRelationshipFilter(filter, available);
  const proofs = selected
    ? [selected.evidenceId, ...(selected.supportingEvidenceIds ?? [])]
        .map((id) => graph.evidence.find((item) => item.id === id))
        .filter((item) => item !== undefined)
    : [];
  const selectEdge = useCallback((edge: GraphEdge) => {
    setSelected(edge);
  }, []);
  const clearSelection = useCallback(() => setSelected(null), []);

  // Toolbar node search: highlights matching nodes and flies to the first.
  const [searchMatches, setSearchMatches] = useState<{
    ids: string[];
    nonce: number;
  } | null>(null);
  useEffect(() => {
    // Deferred inside a timeout: keeps typing responsive on large graphs and
    // avoids synchronous setState in the effect body.
    const handle = setTimeout(() => {
      const needle = nodeQuery.trim().toLowerCase();
      if (needle.length < 2) {
        setSearchMatches(null);
        return;
      }
      const ids = graph.nodes
        .filter(
          (node) =>
            node.path.toLowerCase().includes(needle) ||
            (node.name ?? "").toLowerCase().includes(needle),
        )
        .slice(0, 25)
        .map((node) => node.id);
      setSearchMatches(ids.length ? { ids, nonce: Date.now() } : null);
    }, 120);
    return () => clearTimeout(handle);
  }, [graph, nodeQuery]);

  // Legend: entity categories actually present in the current scope.
  const legendKinds = useMemo(() => {
    if (scope === "files") return ["file"];
    const kinds = new Set(
      graph.nodes
        .filter(
          (node) => scope !== "journey" || journey?.nodeIds.includes(node.id),
        )
        .map((node) => node.kind ?? "file"),
    );
    return [...kinds].sort();
  }, [graph, scope, journey]);

  return (
    <section
      className="graph-region"
      aria-label="Source relationship graph"
      onKeyDownCapture={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        const nodeElement = target.closest(".react-flow__node");
        const edgeElement = target.closest(".react-flow__edge");
        if (nodeElement) {
          const item = byId.get(nodeElement.getAttribute("data-id") ?? "");
          if (item) {
            event.preventDefault();
            event.stopPropagation();
            onOpenFile(item.path, item.startLine);
          }
        } else if (edgeElement) {
          const item = graph.edges.find(
            (edge) => edge.id === edgeElement.getAttribute("data-id"),
          );
          if (item) {
            event.preventDefault();
            event.stopPropagation();
            selectEdge(item);
          }
        }
      }}
    >
      <div className="graph-toolbar">
        <label htmlFor="graph-scope">Scope</label>
        <select
          id="graph-scope"
          value={scope}
          onChange={(event) => {
            setScope(event.target.value as GraphScope);
            setFilter("all");
          }}
        >
          {hasFiles && <option value="files">Files</option>}
          {(hasOtherNodes || !hasFiles) && (
            <option value="all">Files and symbols</option>
          )}
          {journey && journey.nodeIds.length > 0 && (
            <option value="journey">Current journey</option>
          )}
        </select>
        <label htmlFor="edge-filter">Relations</label>
        <select
          id="edge-filter"
          value={effectiveFilter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All</option>
          {available.map(([kind, count]) => (
            <option key={kind} value={kind}>
              {kind} ({count})
            </option>
          ))}
        </select>
        <label className="graph-search" htmlFor="graph-search">
          <span className="sr-only">Search nodes</span>
          <input
            id="graph-search"
            type="search"
            value={nodeQuery}
            onChange={(event) => setNodeQuery(event.target.value)}
            placeholder="Search nodes…"
          />
          {searchMatches && searchMatches.ids.length > 0 && (
            <span className="search-count" role="status">
              {searchMatches.ids.length}
            </span>
          )}
        </label>
        <label className="graph-animations" htmlFor="graph-animations">
          <input
            id="graph-animations"
            type="checkbox"
            checked={animations}
            onChange={(event) => toggleAnimations(event.target.checked)}
          />
          Animations
        </label>
        <div className="graph-legend" aria-hidden="true">
          {legendKinds.map((kind) => (
            <span key={kind} className="legend-chip">
              <span
                className="legend-dot"
                style={{ background: KIND_COLOR[kind] ?? "#2563eb" }}
              />
              {KIND_LABEL[kind] ?? kind}
            </span>
          ))}
        </div>
        <div className="toolbar-zoom">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => viewportApi.current?.zoomIn()}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => viewportApi.current?.zoomOut()}
          >
            <Minus size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Fit view"
            onClick={() => viewportApi.current?.resetView()}
          >
            <Maximize2 size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      {layoutRunning && (
        <p className="graph-status" role="status">
          Laying out the graph…
        </p>
      )}
      <div className="graph-stage-wrap">
        <GraphViewport
          graph={graph}
          scope={scope}
          journey={journey}
          edgeFilter={effectiveFilter}
          selectedEdgeId={selected?.id ?? null}
          focus={null}
          searchMatches={searchMatches}
          apiRef={viewportApi}
          onNodeSelect={(node) => onOpenFile(node.path, node.startLine)}
          onEdgeSelect={selectEdge}
          onStageSelect={clearSelection}
          onLayoutRunning={setLayoutRunning}
          animations={animations}
        />
        {selected && (
          <div
            className="graph-evidence"
            role="region"
            aria-label="Relationship evidence"
          >
            <button
              onClick={() => setSelected(null)}
              aria-label="Close relationship evidence"
            >
              ×
            </button>
            <strong>
              {selected.kind} · {selected.confidence}
            </strong>
            {proofs.map((proof) => (
              <div key={proof.id}>
                <p>
                  {proof.filePath}:{proof.startLine}
                  {proof.endLine !== proof.startLine ? `–${proof.endLine}` : ""}
                </p>
                <pre>{proof.snippet}</pre>
                <button
                  onClick={() => onOpenFile(proof.filePath, proof.startLine)}
                >
                  Open source
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
