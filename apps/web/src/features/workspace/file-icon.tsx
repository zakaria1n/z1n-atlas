import type { JSX } from "react";

/**
 * Language-specific file icons for the repository explorer. Simplified
 * original shapes in each language's widely recognized color; no external
 * icon font or copied icon set.
 */
const S = 16;

function Badge({ color, label }: { color: string; label: string }) {
  return (
    <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" rx="3.5" fill={color} />
      <text
        x="8"
        y="11.2"
        textAnchor="middle"
        fontSize="7"
        fontWeight="700"
        fill="#ffffff"
        fontFamily="system-ui, sans-serif"
      >
        {label}
      </text>
    </svg>
  );
}

export function FileIcon({ path }: { path: string }) {
  const name = path.split("/").pop() ?? path;
  const lower = name.toLowerCase();
  let icon: JSX.Element;
  if (lower.endsWith(".py")) {
    icon = (
      <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M8 1c-2 0-3 .8-3 2v2h3.2v.8H3.4C1.9 5.8 1 6.9 1 8.5c0 1.5.8 2.7 2.3 2.7h1.5V9.4c0-1.4 1.1-2.4 2.5-2.4h3.4c1.2 0 2-.9 2-2.1V3c0-1.3-1.2-2-3.2-2H8zm-1.6 1.5a.8.8 0 110 1.6.8.8 0 010-1.6z"
          fill="#3776ab"
        />
        <path
          d="M8 15c2 0 3-.8 3-2v-2H7.8v-.8h4.8c1.5 0 2.4-1.1 2.4-2.7 0-1.5-.8-2.7-2.3-2.7h-1.5v1.8c0 1.4-1.1 2.4-2.5 2.4H5.3c-1.2 0-2 .9-2 2.1V13c0 1.3 1.2 2 3.2 2H8zm1.6-1.5a.8.8 0 110-1.6.8.8 0 010 1.6z"
          fill="#ffd343"
        />
      </svg>
    );
  } else if (
    lower.endsWith(".js") ||
    lower.endsWith(".mjs") ||
    lower.endsWith(".cjs")
  ) {
    icon = <Badge color="#f7df1e" label="JS" />;
  } else if (lower.endsWith(".jsx")) {
    icon = <Badge color="#61dafb" label="JSX" />;
  } else if (
    lower.endsWith(".ts") ||
    lower.endsWith(".mts") ||
    lower.endsWith(".cts")
  ) {
    icon = <Badge color="#3178c6" label="TS" />;
  } else if (lower.endsWith(".tsx")) {
    icon = <Badge color="#3178c6" label="TSX" />;
  } else if (lower.endsWith(".json")) {
    icon = (
      <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M5.5 2C3.5 2 3 3 3 4.5c0 1.2-.3 2-1.5 2.3v2.4C2.7 9.5 3 10.3 3 11.5C3 13 3.5 14 5.5 14"
          stroke="#f1c40f"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M10.5 2c2 0 2.5 1 2.5 2.5 0 1.2.3 2 1.5 2.3v2.4c-1.2.3-1.5 1.1-1.5 2.3 0 1.5-.5 2.5-2.5 2.5"
          stroke="#f1c40f"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="6.5" cy="8" r="1.1" fill="#f1c40f" />
        <circle cx="9.5" cy="8" r="1.1" fill="#f1c40f" />
      </svg>
    );
  } else if (lower.endsWith(".html")) {
    icon = <Badge color="#e34c26" label="<>" />;
  } else if (lower.endsWith(".css") || lower.endsWith(".scss")) {
    icon = <Badge color="#2965f1" label="#" />;
  } else if (lower.endsWith(".sql")) {
    icon = (
      <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
        <ellipse cx="8" cy="3.5" rx="6" ry="2.2" fill="#e38c00" />
        <path
          d="M2 3.5v4c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-4"
          stroke="#e38c00"
          strokeWidth="1.4"
          fill="none"
        />
        <path
          d="M2 7.5v4c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-4"
          stroke="#e38c00"
          strokeWidth="1.4"
          fill="none"
        />
      </svg>
    );
  } else if (lower.endsWith(".md")) {
    icon = <Badge color="#519aba" label="M" />;
  } else if (lower.endsWith(".yml") || lower.endsWith(".yaml")) {
    icon = (
      <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M8 1.5l5.6 3.2v6.6L8 14.5l-5.6-3.2V4.7L8 1.5z"
          fill="none"
          stroke="#cb5ede"
          strokeWidth="1.4"
        />
        <circle cx="8" cy="8" r="2" fill="#cb5ede" />
      </svg>
    );
  } else if (
    lower.endsWith(".toml") ||
    lower.endsWith(".ini") ||
    lower.endsWith(".env") ||
    lower.startsWith(".") ||
    lower.endsWith(".cfg") ||
    lower.endsWith(".lock") ||
    lower === "dockerfile" ||
    lower.startsWith("dockerfile")
  ) {
    icon = (
      <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M8 1.2l5.6 2.4v3.2c0 3.6-2.3 6.5-5.6 8-3.3-1.5-5.6-4.4-5.6-8V3.6L8 1.2z"
          fill="#8ca0a8"
        />
        <circle cx="8" cy="7.4" r="1.6" fill="#ffffff" />
        <path
          d="M8 9v3"
          stroke="#ffffff"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  } else if (lower.endsWith(".txt") || lower.endsWith(".log")) {
    icon = (
      <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M3 1.5h7l3 3V14.5H3z"
          fill="none"
          stroke="#9aa4ad"
          strokeWidth="1.3"
        />
        <path
          d="M5.5 6h5M5.5 8.5h5M5.5 11h3"
          stroke="#9aa4ad"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>
    );
  } else {
    icon = (
      <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M3 1.5h7l3 3V14.5H3z"
          fill="none"
          stroke="#9aa4ad"
          strokeWidth="1.3"
        />
      </svg>
    );
  }
  return <span className="file-icon">{icon}</span>;
}

export function FolderIcon({ open }: { open: boolean }) {
  return (
    <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
      {open ? (
        <path
          d="M1.5 3.5h4.2l1.4 1.6h7.4v1.2H4.2L2.2 12.5h-1L1.5 3.5z"
          fill="#dcb67a"
        />
      ) : null}
      <path
        d={
          open
            ? "M4.6 6.5h10.4l-1.8 6H2.6l2-6z"
            : "M1.5 3h5l1.5 1.7H14.5V13H1.5V3z"
        }
        fill={open ? "#e5c07b" : "#dcb67a"}
      />
    </svg>
  );
}

export function RepoIcon() {
  return (
    <svg width={S} height={S} viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M4 1.5A2.5 2.5 0 001.5 4v8A2.5 2.5 0 004 14.5h10.5v-2H4.2a.7.7 0 010-1.4h10.3V1.5H4z"
        fill="#2563eb"
      />
      <circle cx="4.1" cy="11.8" r="1.1" fill="#ffffff" />
    </svg>
  );
}
