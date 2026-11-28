"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRepositorySession, type SourceFile } from "./repository-session";
import { parseGitHubRepository } from "@z1n/contracts";
import {
  importPublicRepository,
  readPublicRepositoryFile,
} from "@/lib/api-client";
import { cacheInspections } from "./inspection-cache";
import { ANALYSIS_LIMITS, INDEX_LIMITS } from "./limits-copy";

type Summary = {
  repository: { url: string };
  commit: string;
  files: SourceFile[];
  skipped: number;
  truncated: boolean;
  inventory: { path: string; size: number }[];
  indexTruncated: boolean;
};
export function GitHubImport() {
  const { setSession, beginImport } = useRepositorySession();
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSummary(null);
    const repository = parseGitHubRepository(url);
    if (!repository) {
      setError(
        "Enter a public GitHub repository URL, such as https://github.com/owner/repository.",
      );
      return;
    }
    const isCurrent = beginImport();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const snapshot = await importPublicRepository(
        repository,
        controller.signal,
      );
      if (!isCurrent() || controller.signal.aborted) return;
      setSummary(snapshot);
      setSession({
        label: snapshot.repository.url,
        origin: "github",
        files: snapshot.files,
        skipped: snapshot.skipped,
        truncated: snapshot.truncated,
        commit: snapshot.commit,
        inventory: snapshot.inventory,
        indexTruncated: snapshot.indexTruncated,
        readFile: cacheInspections((path, signal) =>
          readPublicRepositoryFile(
            snapshot.repository.url,
            snapshot.commit,
            path,
            signal,
          ),
        ),
      });
    } catch (error) {
      if (!isCurrent() || controller.signal.aborted) return;
      setError(
        error instanceof Error
          ? error.message
          : "Could not reach the server. Try again.",
      );
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <section className="option">
      <div className="option-icon" aria-hidden="true">
        ↗
      </div>
      <h2>Public GitHub repository</h2>
      <p>Explore a public repository from its default branch.</p>
      <details className="source-details">
        <summary>Analysis limits and exclusions</summary>
        <p>
          For analysis, {ANALYSIS_LIMITS}; {INDEX_LIMITS}. Sensitive paths and
          generated files are excluded.
        </p>
      </details>
      <form onSubmit={submit}>
        <label htmlFor="github-url">GitHub repository URL</label>
        <input
          id="github-url"
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://github.com/owner/repository"
          required
          disabled={busy}
          aria-describedby={error ? "import-error" : undefined}
        />
        <button type="submit" className="import-button" disabled={busy}>
          {busy ? "Reading repository…" : "Import repository"}
        </button>
      </form>
      <p aria-live="polite">
        {busy &&
          "Reading repository metadata and eligible files from GitHub. This may take a moment."}
      </p>
      {busy && (
        <button
          type="button"
          className="provider-clear"
          onClick={() => pending.current?.abort()}
        >
          Cancel import
        </button>
      )}
      {error && (
        <p id="import-error" role="alert" className="error">
          {error}
        </p>
      )}
      {summary && (
        <div className="result" role="status">
          <h3>Repository read</h3>
          <p>{summary.repository.url}</p>
          <p>
            {summary.files.length} files selected for analysis ·{" "}
            {summary.skipped} files skipped
          </p>
          <p>
            {summary.inventory.length} eligible paths indexed for inspection
            {summary.indexTruncated ? "; index is incomplete" : ""}.
          </p>
          <p>
            Commit: <code>{summary.commit.slice(0, 12)}</code>
          </p>
          {summary.truncated && (
            <p>
              GitHub returned a truncated file tree; coverage is incomplete.
            </p>
          )}
          <p>
            Source is held in memory until reload or tab closure. Opening an
            indexed file that was not analyzed reads it from GitHub through the
            configured backend.
          </p>
          <Link className="text-link" href="/workspace">
            Browse imported files →
          </Link>
        </div>
      )}
    </section>
  );
}
