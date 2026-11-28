"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useRepositorySession } from "./repository-session";
import { parseGitHubRepository } from "@z1n/contracts";
import {
  importPublicRepository,
  readPublicRepositoryFile,
} from "@/lib/api-client";
import { cacheInspections } from "./inspection-cache";

export function GitHubImport() {
  const { setSession, beginImport } = useRepositorySession();
  const router = useRouter();
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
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
      router.push("/workspace?analyze=1");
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
        <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
          <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.54v-2.14c-3.1.67-3.75-1.31-3.75-1.31-.51-1.29-1.25-1.63-1.25-1.63-1.01-.69.08-.68.08-.68 1.12.08 1.7 1.15 1.7 1.15.99 1.69 2.6 1.2 3.23.92.1-.72.39-1.2.7-1.48-2.48-.28-5.09-1.24-5.09-5.53 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.95 0 0 .94-.3 3.05 1.15A10.6 10.6 0 0 1 12 6.12c.94 0 1.88.13 2.76.37 2.11-1.44 3.05-1.15 3.05-1.15.61 1.53.23 2.67.11 2.95.72.78 1.15 1.78 1.15 3 0 4.3-2.62 5.25-5.11 5.53.4.35.75 1.02.75 2.06v3.11c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
        </svg>
      </div>
      <h2>Public GitHub repository</h2>
      <p>Explore a public repository from its default branch.</p>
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
          {busy ? "Reading repository…" : "Analyze repository"}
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
    </section>
  );
}
