"use client";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import type { ChatAnswer } from "@z1n/contracts";
import { useProviderSession } from "@/features/provider-settings/provider-session";
import { useServerAiStatus } from "@/features/provider-settings/server-ai";
import {
  useRepositorySession,
  type RepositorySession,
} from "@/features/repository-import/repository-session";
import { askRepository } from "@/lib/api-client";

/**
 * Minimal markdown for model claims: paragraphs, lists, `inline code`,
 * **bold**, *emphasis* and fenced code blocks. Claims come from the
 * validated answer pipeline, so the subset stays small by construction.
 */
function renderInline(text: string, keyPrefix: string) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
      return <code key={key}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2)
      return <em key={key}>{part.slice(1, -1)}</em>;
    return <Fragment key={key}>{part}</Fragment>;
  });
}

function MarkdownLite({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split(/\r?\n/);
  let paragraph: string[] = [];
  let list: string[] | null = null;
  let code: string[] | null = null;
  const flushParagraph = (key: string) => {
    if (paragraph.length)
      blocks.push(<p key={key}>{renderInline(paragraph.join(" "), key)}</p>);
    paragraph = [];
  };
  const flushList = (key: string) => {
    if (list?.length)
      blocks.push(
        <ul key={key}>
          {list.map((item, index) => (
            <li key={`${key}-${index}`}>
              {renderInline(item, `${key}-${index}`)}
            </li>
          ))}
        </ul>,
      );
    list = null;
  };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    const key = `b${index}`;
    if (line.trim().startsWith("```")) {
      flushParagraph(`${key}p`);
      flushList(`${key}l`);
      if (code === null) {
        code = [];
      } else {
        const source = code;
        blocks.push(
          <pre key={key} className="assistant-code">
            <code>{source.join("\n")}</code>
          </pre>,
        );
        code = null;
      }
      continue;
    }
    if (code !== null) {
      code.push(line);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      flushParagraph(`${key}p`);
      if (list === null) list = [];
      list.push(line.replace(/^\s*[-*]\s+/, ""));
      continue;
    }
    flushList(`${key}l`);
    if (line.trim()) paragraph.push(line.trim());
    else flushParagraph(`${key}p`);
  }
  flushParagraph("bp");
  flushList("bl");
  if (code !== null) {
    const source = code;
    blocks.push(
      <pre key="bcode" className="assistant-code">
        <code>{source.join("\n")}</code>
      </pre>,
    );
  }
  return <>{blocks}</>;
}

type CitationButtonProps = {
  filePath: string;
  startLine: number;
  endLine: number;
  relationship?: { kind: string; confidence: string };
  onOpen: (path: string, line: number) => void;
};

function CitationButton({
  filePath,
  startLine,
  endLine,
  relationship,
  onOpen,
}: CitationButtonProps) {
  return (
    <li>
      <button
        className="text-link citation-button"
        type="button"
        onClick={() => onOpen(filePath, startLine)}
      >
        {filePath}:{startLine}
        {endLine !== startLine && `–${endLine}`}
      </button>
      {relationship && (
        <span>
          {" "}
          · {relationship.kind} ({relationship.confidence})
        </span>
      )}
    </li>
  );
}

type Turn =
  { role: "user"; text: string } | { role: "assistant"; answer: ChatAnswer };

const clamp = (text: string) =>
  text.length > 500 ? `${text.slice(0, 499)}…` : text;

export function Assistant({
  session,
  onOpenCitation,
}: {
  session: RepositorySession | null;
  onOpenCitation: (path: string, line: number) => void;
}) {
  const { session: provider } = useProviderSession();
  const serverAi = useServerAiStatus();
  const server = serverAi?.available ? serverAi : null;
  const ownKey = Boolean(provider.apiKey && provider.model);
  const serverManaged = server !== null;
  const authorized = !ownKey || provider.sourceSharing;
  const { analysisId } = useRepositorySession();
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const transcript = useRef<HTMLDivElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    transcript.current?.scrollTo({ top: transcript.current.scrollHeight });
  }, [turns, loading]);
  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setLoading(false);
  }
  async function submit() {
    const current = question;
    if (!session || current.trim().length < 2 || loading) return;
    if (!authorized) return;
    setQuestion("");
    cancel();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError("");
    try {
      const result = await askRepository(
        {
          question: current,
          files: session.files.map(({ path, content }) => ({ path, content })),
          origin: session.origin,
          consent: true,
          providerConsent: true,
          analysisId,
          // Bounded follow-up context: the last two exchanges only.
          history: turns.slice(-4).map((turn) =>
            turn.role === "user"
              ? turn
              : {
                  role: "assistant" as const,
                  text: clamp(
                    turn.answer.claims.map((claim) => claim.text).join(" ") ||
                      turn.answer.uncertainties.join(" "),
                  ),
                },
          ),
          ...(ownKey
            ? {
                ai: {
                  provider: provider.provider,
                  apiKey: provider.apiKey,
                  model: provider.model,
                  providerConsent: true as const,
                },
              }
            : { serverAi: true }),
        },
        controller.signal,
      );
      if (pending.current === controller) {
        setTurns((previous) => [
          ...previous,
          { role: "user", text: clamp(current) },
          { role: "assistant", answer: result },
        ]);
      }
    } catch (reason) {
      if (pending.current === controller)
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not answer this question.",
        );
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }
  if (!session) return <p>Import a project before asking about its source.</p>;
  if (!ownKey && !serverManaged)
    return (
      <p>
        Choose a provider, key and model in{" "}
        <Link href="/settings" className="text-link">
          Settings
        </Link>{" "}
        to ask a question. A development server with backend keys can also
        answer without a personal key.
      </p>
    );
  return (
    <div className="assistant-content">
      {ownKey && !provider.sourceSharing ? (
        <p>
          To ask questions, authorize source sharing once in{" "}
          <Link href="/settings" className="text-link">
            Settings
          </Link>
          : relevant excerpts of the analyzed project are then sent to{" "}
          {provider.provider} until you revoke it there.
        </p>
      ) : (
        <p className="assistant-notice">
          {ownKey
            ? `Relevant source excerpts may be sent to ${provider.provider}; adjust this anytime in Settings.`
            : "Processed by your local backend; only relevant excerpts leave it, to its managed provider."}
        </p>
      )}
      {turns.length > 0 && (
        <div className="assistant-transcript" ref={transcript}>
          {turns.map((turn, index) =>
            turn.role === "user" ? (
              <p key={index} className="assistant-question">
                {turn.text}
              </p>
            ) : (
              <div key={index} className="assistant-message">
                {turn.answer.claims.map((claim, claimIndex) => (
                  <div key={claimIndex}>
                    <MarkdownLite text={claim.text} />
                    {claim.citations.length > 0 && (
                      <ul className="assistant-citations">
                        {claim.citations.map((citation) => (
                          <CitationButton
                            key={citation.id}
                            filePath={citation.filePath}
                            startLine={citation.startLine}
                            endLine={citation.endLine}
                            relationship={citation.relationship}
                            onOpen={onOpenCitation}
                          />
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
                {turn.answer.uncertainties.length > 0 && (
                  <div className="assistant-uncertainties">
                    <p>Uncertainty</p>
                    <ul>
                      {turn.answer.uncertainties.map((item, itemIndex) => (
                        <li key={itemIndex}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ),
          )}
        </div>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="assistant-question" className="sr-only">
          Your question
        </label>
        <textarea
          id="assistant-question"
          rows={3}
          maxLength={1000}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about the analyzed source…"
          required
          minLength={2}
        />
        <div className="provider-actions">
          <button
            className="button provider-submit"
            type="submit"
            disabled={loading || !authorized || question.trim().length < 2}
          >
            Ask
          </button>
          {loading && (
            <button type="button" className="provider-clear" onClick={cancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
      <p role="status" aria-live="polite">
        {loading ? "Finding evidence and preparing an answer…" : error}
      </p>
    </div>
  );
}
