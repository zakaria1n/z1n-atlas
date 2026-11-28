"use client";

import Link from "next/link";
import { useRepositorySession } from "./repository-session";

export function ReturnToWorkspace() {
  const { session } = useRepositorySession();
  return session ? (
    <div className="open-project-footer">
      <Link href="/workspace" className="secondary workspace-return">
        Return to workspace
      </Link>
    </div>
  ) : null;
}
