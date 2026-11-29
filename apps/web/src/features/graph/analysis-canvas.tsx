"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AnalysisJob, CodeGraph, Journey } from "@z1n/contracts";
import {
  useRepositorySession,
  type RepositorySession,
} from "@/features/repository-import/repository-session";
import { analyzeRepository, apiOrigin } from "@/lib/api-client";
import { GraphCanvas } from "./graph-canvas";

export function AnalysisCanvas({
  session,
  onOpenFile,
  onGraph,
  journeyView,
}: {
  session: RepositorySession;
  onOpenFile: (path: string, line?: number) => void;
  onGraph?: (graph: CodeGraph) => void;
  journeyView?: { journey: Journey; nonce: number } | null;
}) {
  const { setAnalysisId } = useRepositorySession();
  const [graph, setGraph] = useState<CodeGraph | null>(null);
  const publish = useCallback(
    (value: CodeGraph | null) => {
      setGraph(value);
      if (value) onGraph?.(value);
    },
    [onGraph],
  );
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(true);
  const [stage, setStage] =
    useState<Extract<AnalysisJob, { status: "running" }>["stage"]>("parsing");
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  // Dev-only renderer-benchmark hook: a seeded recorded graph drives the
  // real workspace without a network analysis round trip. Production builds
  // never take this branch.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const seeded = sessionStorage.getItem("z1n_bench_graph");
    if (!seeded) return;
    // Applied one frame after mount: keeps the effect free of synchronous
    // state updates so the first server/client render stays identical.
    const frame = requestAnimationFrame(() => {
      try {
        const recorded = JSON.parse(seeded) as CodeGraph;
        publish(recorded);
        setAnalysisId(recorded.analysisId);
      } catch {
        /* Ignore malformed seeds; the normal flow stays available. */
      }
    });
    return () => cancelAnimationFrame(frame);
    // setAnalysisId is stable context state and not a real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function analyze(approved = false) {
    let origin: URL;
    try {
      origin = new URL(apiOrigin());
    } catch {
      setPreparing(false);
      setError("The configured server address is invalid.");
      return;
    }
    const localServer = ["localhost", "127.0.0.1", "[::1]"].includes(
      origin.hostname,
    );
    if (session.origin === "local" && !localServer && !approved) {
      setPreparing(false);
      dialog.current?.showModal();
      return;
    }
    setError("");
    setBusy(true);
    setPreparing(false);
    setStage("parsing");
    dialog.current?.close();
    const controller = new AbortController();
    request.current = controller;
    try {
      const result = await analyzeRepository(
        {
          origin: session.origin,
          consent: session.origin === "local",
          files: session.files.map(({ path, content }) => ({ path, content })),
        },
        controller.signal,
        setStage,
      );
      publish(result);
      setAnalysisId(result.analysisId);
    } catch (error) {
      if (!controller.signal.aborted)
        setError(error instanceof Error ? error.message : "Analysis failed.");
    } finally {
      request.current = null;
      setBusy(false);
    }
  }
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (new URLSearchParams(window.location.search).get("analyze") === "1") {
        window.history.replaceState(null, "", "/workspace");
        void analyze();
      } else {
        setPreparing(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
    // The import navigation requests exactly one analysis for this session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  let server = "unavailable";
  try {
    server = apiOrigin();
  } catch {
    /* Address validation is reported when analysis starts. */
  }
  if (graph)
    return (
      <GraphCanvas
        graph={graph}
        onOpenFile={onOpenFile}
        journeyView={journeyView}
      />
    );
  return (
    <div className="empty">
      <div className="empty-mark" aria-hidden="true">
        <Image src="/assets/logo-mark.svg" alt="" width={52} height={41} />
      </div>
      {busy || preparing ? (
        <>
          <h1>Analyzing your project.</h1>
          <p>Building your code map…</p>
        </>
      ) : (
        <>
          <h1>Your files are ready.</h1>
          <p>
            Build an evidence-backed static map from the selected source files.
          </p>
          <button className="button primary" onClick={() => void analyze()}>
            Analyze project →
          </button>
        </>
      )}
      {busy && (
        <p role="status">
          {
            {
              parsing: "Parsing selected source…",
              imports: "Resolving imports…",
              symbols: "Resolving symbols and calls…",
              frameworks: "Analyzing framework relationships…",
              validating: "Validating graph evidence…",
            }[stage]
          }{" "}
          <button
            className="text-link"
            onClick={() => request.current?.abort()}
          >
            Cancel
          </button>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <dialog
        ref={dialog}
        className="panel"
        aria-labelledby="analysis-consent-title"
      >
        <h2 id="analysis-consent-title">Analyze selected files</h2>
        <p>
          Analysis sends {session.files.length} selected files to the configured
          backend at <strong>{server}</strong>. Source is processed in memory
          and is not executed. A remote backend receives the selected source.
        </p>
        {session.origin === "local" && (
          <label className="consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />{" "}
            I agree to send these local files to this backend for analysis.
          </label>
        )}
        <div className="dialog-actions">
          <button className="secondary" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button
            className="button primary"
            disabled={session.origin === "local" && !consent}
            onClick={() => void analyze(true)}
          >
            Send and analyze
          </button>
        </div>
      </dialog>
    </div>
  );
}
