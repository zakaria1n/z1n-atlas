import Link from "next/link";
import { LocalImport } from "@/features/repository-import/local-import";
import { GitHubImport } from "@/features/repository-import/github-import";
import { Header } from "@/components/layout/header";

export default function ImportPage() {
  return (
    <div className="shell">
      <Header />
      <main className="interior open-project">
        <div className="open-project-heading">
          <div>
            <p className="eyebrow">
              <span /> Your code atlas
            </p>
            <h1>Start with a project.</h1>
            <p className="intro">
              Explore the connections in a codebase, one question at a time.
            </p>
          </div>
          <div className="open-project-index" aria-hidden="true">
            <span>01 / OPEN</span>
            <strong>
              Source in.
              <br />
              Understanding out.
            </strong>
            <span>READ ONLY · LOCAL FIRST</span>
          </div>
        </div>
        <div className="open-project-section">
          <span>Choose a source</span>
          <span>01 — 02</span>
        </div>
        <div className="options">
          <GitHubImport />
          <LocalImport />
        </div>
        <div className="open-project-footer">
          <p className="privacy">
            Your source is read only. Files are never modified or executed.
          </p>
          <Link href="/workspace" className="text-link">
            Return to workspace →
          </Link>
        </div>
      </main>
    </div>
  );
}
