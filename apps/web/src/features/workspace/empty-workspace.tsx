"use client";
import Link from "next/link";
import Image from "next/image";
import { Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CodeGraph, Journey } from "@z1n/contracts";
import {
  useRepositorySession,
  type SourceFile,
} from "@/features/repository-import/repository-session";
import { buildFileTree } from "@/features/repository-explorer/file-tree";
import { FileTree } from "@/features/repository-explorer/file-tree-view";
import { AnalysisCanvas } from "@/features/graph/analysis-canvas";
import { CodeView } from "@/features/repository-explorer/code-view";
import { Assistant } from "@/features/chat/assistant";
import { FileIcon, RepoIcon, SourceIcon } from "@/features/workspace/file-icon";

// A filtered list is rendered fully expanded, so its size is bounded to keep
// the explorer responsive on large indexes.
const MAX_FILTER_RESULTS = 500;
const EXPLORER_MIN = 200;
const EXPLORER_MAX = 420;

export function EmptyWorkspace() {
  const { session } = useRepositorySession();
  const inspectionRequest = useRef<AbortController | null>(null);
  useEffect(() => () => inspectionRequest.current?.abort(), []);
  // Mobile uses slide-over panels: the explorer starts closed there so it
  // never blocks the graph, and it closes on file selection.
  const [isMobile, setIsMobile] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [explorerWidth, setExplorerWidth] = useState(272);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 900px)");
    const update = () => {
      setIsMobile(media.matches);
      setExplorerOpen((open) => (media.matches ? false : open || true));
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [graph, setGraph] = useState<CodeGraph | null>(null);
  const [journeyView, setJourneyView] = useState<{
    journey: Journey;
    nonce: number;
  } | null>(null);
  const [query, setQuery] = useState("");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [selectedLine, setSelectedLine] = useState<number | undefined>();
  const [sourceOpen, setSourceOpen] = useState(false);
  const [selected, setSelected] = useState<SourceFile | null>(null);
  const [inspectionBusy, setInspectionBusy] = useState(false);
  const [inspectionError, setInspectionError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  // Independent panel state: explorer visibility, the selected file and the
  // source pane are separate — opening one never closes another.
  const selectFile = useCallback(
    (path: string, line?: number) => {
      inspectionRequest.current?.abort();
      inspectionRequest.current = null;
      setSelectedLine(line);
      setSelectedPath(path);
      setSelected(null);
      setInspectionError("");
      setCopyMessage("");
      setInspectionBusy(false);
      setSourceOpen(true);
      // On mobile the explorer is a slide-over: free the source view.
      if (isMobile) setExplorerOpen(false);
      const existing = session?.files.find((file) => file.path === path);
      if (existing) {
        setSelected(existing);
        return;
      }
      if (!session?.readFile) {
        setInspectionError("This file is unavailable for inspection.");
        return;
      }
      const controller = new AbortController();
      inspectionRequest.current = controller;
      setInspectionBusy(true);
      void session
        .readFile(path, controller.signal)
        .then((file) => {
          if (inspectionRequest.current === controller) setSelected(file);
        })
        .catch((error) => {
          if (inspectionRequest.current === controller)
            setInspectionError(
              error instanceof Error
                ? error.message
                : "Could not read this file.",
            );
        })
        .finally(() => {
          if (inspectionRequest.current === controller) {
            inspectionRequest.current = null;
            setInspectionBusy(false);
          }
        });
    },
    [session, isMobile],
  );

  const onGraph = useCallback((value: CodeGraph) => setGraph(value), []);

  // Explorer width resizer.
  const startExplorerResize = (event: React.PointerEvent) => {
    const startX = event.clientX;
    const startWidth = explorerWidth;
    const onMove = (move: PointerEvent) => {
      setExplorerWidth(
        Math.min(
          EXPLORER_MAX,
          Math.max(EXPLORER_MIN, startWidth + move.clientX - startX),
        ),
      );
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // Source pane height resizer: the grid reflows and sigma follows.
  const sourcePane = useRef<HTMLElement>(null);
  const startSourceResize = (event: React.PointerEvent) => {
    const pane = sourcePane.current;
    if (!pane) return;
    const startHeight = pane.getBoundingClientRect().height;
    const startY = event.clientY;
    const onMove = (move: PointerEvent) => {
      const height = Math.min(
        Math.max(140, Math.round(startHeight + startY - move.clientY)),
        Math.round(window.innerHeight * 0.7),
      );
      pane.style.height = `${height}px`;
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const indexed = session?.inventory;
  const analyzed = session?.files;
  const inventory = useMemo(
    () => indexed ?? analyzed ?? [],
    [indexed, analyzed],
  );
  const needle = query.trim().toLowerCase();
  const { tree, matchCount } = useMemo(() => {
    if (!needle) return { tree: buildFileTree(inventory), matchCount: 0 };
    const matches = inventory.filter((file) =>
      file.path.toLowerCase().includes(needle),
    );
    return {
      tree: buildFileTree(matches.slice(0, MAX_FILTER_RESULTS)),
      matchCount: matches.length,
    };
  }, [inventory, needle]);

  return (
    <main className="workspace-shell">
      <header className="shell-header">
        <Link href="/" className="shell-brand" aria-label="Z1N Atlas home">
          <Image
            src="/assets/logo-horizontal.svg"
            alt=""
            width={150}
            height={36}
            priority
          />
        </Link>
        <span className="shell-repo" title={session?.label ?? ""}>
          {session ? (
            <>
              <SourceIcon origin={session.origin} />{" "}
              <span className="repo-name">{session.label}</span>
            </>
          ) : (
            "No project open"
          )}
        </span>
        <span className="shell-spring" />
        {graph && (
          <details className="shell-details">
            <summary>Project details</summary>
            <div className="details-popover">
              <p>
                {inventory.length} indexed paths · {session?.files.length} files
                analyzed
                {session?.indexTruncated ? " · index incomplete" : ""}.
              </p>
              {session?.inventory &&
                session.inventory.length > session.files.length && (
                  <p>
                    Analyzing {session.files.length} of{" "}
                    {session.inventory.length} indexed files; coverage is
                    partial.
                  </p>
                )}
              <p>{graph.notice}</p>
              <p>
                {graph.unresolved} unresolved imports or routes ·{" "}
                {graph.unresolvedCalls} unresolved calls.
              </p>
            </div>
          </details>
        )}
        <button
          className={explorerOpen ? "shell-toggle active" : "shell-toggle"}
          aria-expanded={explorerOpen}
          aria-pressed={explorerOpen}
          onClick={() => setExplorerOpen((open) => !open)}
        >
          Explorer
        </button>
        <button
          className={assistantOpen ? "shell-toggle active" : "shell-toggle"}
          aria-expanded={assistantOpen}
          aria-pressed={assistantOpen}
          onClick={() => setAssistantOpen((open) => !open)}
        >
          Atlas AI
        </button>
        <Link href="/settings" className="shell-link">
          Settings
        </Link>
      </header>
      <div className="shell-body">
        {explorerOpen && (
          <>
            <aside
              className="shell-explorer"
              style={{ width: explorerWidth }}
              aria-label="Repository explorer"
            >
              <div className="explorer-head">
                {session ? (
                  <SourceIcon origin={session.origin} />
                ) : (
                  <RepoIcon />
                )}
                <strong>
                  {session ? session.label.split("/").pop() : "Explorer"}
                </strong>
              </div>
              {session ? (
                <>
                  <label htmlFor="file-search" className="sr-only">
                    Filter files
                  </label>
                  <input
                    id="file-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search paths…"
                  />
                  <div className="explorer-tree">
                    {tree.length ? (
                      <FileTree
                        nodes={tree}
                        onSelect={selectFile}
                        expanded={Boolean(needle)}
                        selectedPath={selectedPath}
                      />
                    ) : (
                      <p className="explorer-note">No matching files.</p>
                    )}
                    {matchCount > MAX_FILTER_RESULTS && (
                      <p className="explorer-note">
                        Showing the first {MAX_FILTER_RESULTS} of {matchCount}{" "}
                        matching paths.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div className="explorer-note">
                  <p>No project is open.</p>
                  <Link href="/import" className="text-link">
                    Import options →
                  </Link>
                </div>
              )}
            </aside>
            <div
              className="explorer-resizer"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize explorer"
              onPointerDown={startExplorerResize}
            />
          </>
        )}
        <section className="shell-central">
          {session ? (
            <AnalysisCanvas
              session={session}
              onOpenFile={selectFile}
              onGraph={onGraph}
              journeyView={journeyView}
            />
          ) : (
            <div className="empty">
              <div className="empty-mark" aria-hidden="true">
                <Image
                  src="/assets/logo-mark.svg"
                  alt=""
                  width={52}
                  height={41}
                />
              </div>
              <h1>Your atlas starts here.</h1>
              <p>
                Import a project to inspect its files and build a source map.
              </p>
              <Link href="/import" className="button primary">
                Explore import options →
              </Link>
            </div>
          )}
          {sourceOpen && (
            <>
              <div
                className="source-resizer"
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize source viewer"
                onPointerDown={startSourceResize}
              />
              <section
                className="source-pane"
                aria-label="Code inspector"
                ref={sourcePane}
              >
                <div className="source-head">
                  {selectedPath && <FileIcon path={selectedPath} />}
                  <span className="source-name">
                    {selectedPath?.split("/").pop()}
                  </span>
                  <span className="source-path" title={selectedPath ?? ""}>
                    {selectedPath}
                  </span>
                  <span className="shell-spring" />
                  <span role="status" className="source-copy-note">
                    {copyMessage}
                  </span>
                  <button
                    className="source-action"
                    type="button"
                    onClick={() => {
                      if (!selected || !navigator.clipboard) {
                        setCopyMessage("Could not copy.");
                        return;
                      }
                      void navigator.clipboard.writeText(selected.content).then(
                        () => setCopyMessage("Copied"),
                        () => setCopyMessage("Could not copy"),
                      );
                    }}
                  >
                    Copy
                  </button>
                  <button
                    className="source-action"
                    type="button"
                    aria-label="Close source viewer"
                    onClick={() => {
                      setSourceOpen(false);
                      inspectionRequest.current?.abort();
                      inspectionRequest.current = null;
                      setInspectionBusy(false);
                    }}
                  >
                    ×
                  </button>
                </div>
                {inspectionBusy && (
                  <p role="status" className="source-note">
                    Reading source…
                  </p>
                )}
                {inspectionError && (
                  <p role="alert" className="source-note">
                    {inspectionError}
                  </p>
                )}
                {selected && (
                  <>
                    {!session?.files.some(
                      (file) => file.path === selected.path,
                    ) && (
                      <p className="source-note">
                        This file is indexed but not part of the analyzed
                        selection.
                      </p>
                    )}
                    <div className="source-scroll">
                      <CodeView file={selected} highlightLine={selectedLine} />
                    </div>
                  </>
                )}
              </section>
            </>
          )}
        </section>
        <aside
          className="shell-assistant"
          aria-label="Atlas AI"
          style={{ display: assistantOpen ? undefined : "none" }}
        >
          <div className="assistant-head">
            <strong>
              <Sparkles size={15} aria-hidden="true" /> Atlas AI
            </strong>
            <button
              className="source-action"
              aria-label="Close Atlas AI"
              onClick={() => setAssistantOpen(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <Assistant
            key={graph?.analysisId ?? session?.label ?? "empty"}
            session={session}
            graph={graph}
            onShowJourney={(journey) => {
              setJourneyView({ journey, nonce: Date.now() });
              if (isMobile) setAssistantOpen(false);
            }}
            onOpenCitation={(path, line) => {
              selectFile(path, line);
              if (isMobile) setAssistantOpen(false);
            }}
          />
        </aside>
      </div>
      <footer className="shell-status">
        <span>
          {session
            ? `${session.files.length} analyzed · ${inventory.length} indexed`
            : "No project open"}
        </span>
        <span className="shell-spring" />
        <span>Read-only analysis · evidence-backed</span>
      </footer>
    </main>
  );
}
