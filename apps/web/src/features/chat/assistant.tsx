"use client";
import Link from "next/link";
import { ArrowUp, Square, Copy, Pencil } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import type { ChatAnswer, CodeGraph, Journey } from "@z1n/contracts";
import { useProviderSession } from "@/features/provider-settings/provider-session";
import { useServerAiStatus } from "@/features/provider-settings/server-ai";
import {
  useRepositorySession,
  type RepositorySession,
} from "@/features/repository-import/repository-session";
import { askRepository, requestJourney } from "@/lib/api-client";
import { classifyIntent, stepIndex } from "./intent";
import { JourneyMessage } from "./journey-message";
import { EvidenceMap } from "./evidence-map";
import { boundedHistory } from "./history";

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
  let ordered = false;
  let code: string[] | null = null;
  const flushParagraph = (key: string) => {
    if (paragraph.length)
      blocks.push(<p key={key}>{renderInline(paragraph.join(" "), key)}</p>);
    paragraph = [];
  };
  const flushList = (key: string) => {
    if (list?.length)
      blocks.push(
        ordered ? (
          <ol key={key}>
            {list.map((item, index) => (
              <li key={`${key}-${index}`}>
                {renderInline(item, `${key}-${index}`)}
              </li>
            ))}
          </ol>
        ) : (
          <ul key={key}>
            {list.map((item, index) => (
              <li key={`${key}-${index}`}>
                {renderInline(item, `${key}-${index}`)}
              </li>
            ))}
          </ul>
        ),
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
    const heading = line.match(/^\s*#{1,4}\s+(.+)/);
    if (heading) {
      flushParagraph(`${key}p`);
      flushList(`${key}l`);
      blocks.push(<h4 key={key}>{renderInline(heading[1]!, key)}</h4>);
      continue;
    }
    if (
      /^\s*\|/.test(line) &&
      /^\s*\|?[\s:|-]+\|\s*$/.test(lines[index + 1] ?? "")
    ) {
      flushParagraph(`${key}p`);
      flushList(`${key}l`);
      const cells = (row: string) =>
        row
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((cell) => cell.trim());
      const headers = cells(line);
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && /^\s*\|/.test(lines[index]!))
        rows.push(cells(lines[index++]!));
      index--;
      blocks.push(
        <div className="assistant-table" key={key}>
          <table>
            <thead>
              <tr>
                {headers.map((cell, i) => (
                  <th key={i}>{renderInline(cell, `${key}h${i}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{renderInline(cell, `${key}${i}-${j}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*(?:[-*]|\d+[.)])\s+/.test(line)) {
      flushParagraph(`${key}p`);
      const isOrdered = /^\s*\d+[.)]\s+/.test(line);
      if (list && ordered !== isOrdered) flushList(`${key}l`);
      ordered = isOrdered;
      if (list === null) list = [];
      list.push(line.replace(/^\s*(?:[-*]|\d+[.)])\s+/, ""));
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
  | { role: "user"; text: string }
  | { role: "assistant"; answer: ChatAnswer }
  | { role: "journey"; goal: string; result: Journey }
  | { role: "journey-followup"; text: string; path?: string; line?: number };

const clamp = (text: string) =>
  text.length > 3000 ? `${text.slice(0, 2999)}…` : text;

export function Assistant({
  session,
  onOpenCitation,
  graph,
  onShowJourney,
}: {
  session: RepositorySession | null;
  onOpenCitation: (path: string, line: number) => void;
  graph: CodeGraph | null;
  onShowJourney: (journey: Journey) => void;
}) {
  const { session: provider } = useProviderSession();
  const serverAi = useServerAiStatus();
  const server = serverAi?.available ? serverAi : null;
  const ownKey = Boolean(provider.apiKey && provider.model);
  const serverManaged = server !== null;
  const authorized = !ownKey || provider.sourceSharing;
  const { analysisId } = useRepositorySession();
  const [question, setQuestion] = useState("");
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [progress, setProgress] = useState("");
  const transcript = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    transcript.current?.scrollTo({ top: transcript.current.scrollHeight });
  }, [turns, loading, draft]);
  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setLoading(false);
    setDraft("");
    setProgress("");
  }
  function copyText(text: string) {
    if (!navigator.clipboard) {
      setCopyStatus("Copy is unavailable.");
      return;
    }
    void navigator.clipboard.writeText(text).then(
      () => setCopyStatus("Copied."),
      () => setCopyStatus("Could not copy."),
    );
  }
  async function submit() {
    const current = question;
    if (!session || current.trim().length < 2 || loading) return;
    const priorTurns = editIndex === null ? turns : turns.slice(0, editIndex);
    const previousJourney = [...priorTurns]
      .reverse()
      .find((turn) => turn.role === "journey");
    const intent = classifyIntent(current, Boolean(previousJourney));
    const staticJourney = intent === "journey" && /\bstatic\b/i.test(current);
    if (!authorized && intent !== "journey-followup" && !staticJourney) return;
    setQuestion("");
    setEditIndex(null);
    if (input.current) input.current.style.height = "";
    cancel();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setProgress("Preparing request");
    setError("");
    setCopyStatus("");
    setTurns([...priorTurns, { role: "user", text: current }]);
    try {
      if (
        intent === "journey-followup" &&
        previousJourney?.role === "journey" &&
        graph
      ) {
        const index = stepIndex(current);
        const id =
          index === null ? undefined : previousJourney.result.nodeIds[index];
        const node = graph.nodes.find((item) => item.id === id);
        const explanation = previousJourney.result.explanations?.find(
          (item) => item.nodeId === id,
        );
        setTurns((previous) => [
          ...previous,
          {
            role: "journey-followup",
            text: node
              ? `${node.name ?? node.path}: ${explanation?.text ?? "Inspect the source for this step; no additional explanation was provided."} ${explanation?.support ? `(${explanation.support.level}; ${explanation.support.note ?? "inspect source to verify"})` : "(Support not established; inspect source.)"}`
              : index === null
                ? `The saved journey contains ${previousJourney.result.nodeIds.length} steps. ${previousJourney.result.uncertainties.join(" ")} Select a numbered step to inspect its source.`
                : "Please specify a numbered step present in the journey.",
            path: node?.path,
            line: node?.startLine,
          },
        ]);
        return;
      }
      if (intent === "journey") {
        if (!graph)
          throw new Error("Analyze the project before requesting a journey.");
        if (current.trim().length > 500)
          throw new Error("Journey questions must be 500 characters or fewer.");
        const result = await requestJourney(
          {
            goal: current,
            origin: session.origin,
            consent: true,
            analysisId: graph.analysisId,
            files: session.files.map(({ path, content }) => ({
              path,
              content,
            })),
            ...(!staticJourney && ownKey
              ? {
                  ai: {
                    provider: provider.provider,
                    apiKey: provider.apiKey,
                    model: provider.model,
                    providerConsent: true as const,
                  },
                }
              : !staticJourney && serverManaged
                ? { serverAi: true, providerConsent: true as const }
                : {}),
          },
          graph,
          controller.signal,
        );
        if (pending.current === controller)
          setTurns((previous) => [
            ...previous,
            { role: "journey", goal: current, result },
          ]);
        return;
      }
      if (!ownKey && !serverManaged)
        throw new Error(
          "Configure an AI provider in Settings to ask general questions. Static journeys remain available.",
        );
      const result = await askRepository(
        {
          question: current,
          files: session.files.map(({ path, content }) => ({ path, content })),
          origin: session.origin,
          consent: true,
          providerConsent: true,
          analysisId,
          history: boundedHistory(
            priorTurns.map((turn) =>
              turn.role === "user"
                ? { role: "user" as const, text: clamp(turn.text) }
                : turn.role === "assistant"
                  ? {
                      role: "assistant" as const,
                      text: clamp(
                        turn.answer.claims
                          .map((claim) => claim.text)
                          .join(" ") ||
                          turn.answer.message ||
                          turn.answer.uncertainties.join(" "),
                      ),
                    }
                  : turn.role === "journey"
                    ? {
                        role: "assistant" as const,
                        text: clamp(
                          `Previously displayed static relationships, not a runtime trace: ${turn.result.nodeIds
                            .map((id) => {
                              const node = graph?.nodes.find(
                                (item) => item.id === id,
                              );
                              return node
                                ? `${node.name ?? node.path} (${node.path})`
                                : id;
                            })
                            .join(
                              " → ",
                            )}. ${turn.result.uncertainties.join(" ")}`,
                        ),
                      }
                    : { role: "assistant" as const, text: clamp(turn.text) },
            ),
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
        (text) => {
          if (pending.current === controller) setDraft(text);
        },
        (message) => {
          if (pending.current === controller) setProgress(message);
        },
      );
      if (pending.current === controller) {
        setTurns((previous) => [
          ...previous,
          { role: "assistant", answer: result },
        ]);
      }
    } catch (reason) {
      if (pending.current === controller) {
        setQuestion((value) => value || current);
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not answer this question.",
        );
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
        setDraft("");
        setProgress("");
      }
    }
  }
  if (!session) return <p>Import a project before asking about its source.</p>;
  const suggestions = [
    "What is the overall architecture?",
    "Which routes does this project expose?",
    "Trace a feature from the interface to the database.",
  ];
  return (
    <div className="assistant-content">
      <div className="assistant-meta">
        <span>
          {ownKey
            ? `${provider.provider} · ${provider.model}`
            : serverManaged
              ? `${server?.provider}${server?.model ? ` · ${server.model}` : ""}`
              : "Static exploration"}
        </span>
        {turns.length > 0 && (
          <button
            type="button"
            className="assistant-clear"
            onClick={() => {
              cancel();
              setTurns([]);
              setEditIndex(null);
              setError("");
              setCopyStatus("");
            }}
          >
            Clear conversation
          </button>
        )}
      </div>
      {turns.length === 0 && !loading && (
        <div className="assistant-suggestions">
          <p>Start with a question about the analyzed project:</p>
          <div>
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                className="suggestion-chip"
                onClick={() => setQuestion(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}
      {ownKey && !provider.sourceSharing ? (
        <p>
          To ask questions, authorize source sharing once in{" "}
          <Link href="/settings" className="text-link">
            Settings
          </Link>
          : relevant excerpts of the analyzed project are then sent to{" "}
          {provider.provider} until you revoke it there.
        </p>
      ) : !ownKey && !serverManaged ? (
        <p>
          Static journeys are available. Configure an AI provider in{" "}
          <Link href="/settings" className="text-link">
            Settings
          </Link>{" "}
          for explanations.
        </p>
      ) : null}
      {turns.length > 0 && (
        <div className="assistant-transcript" ref={transcript}>
          {turns.map((turn, index) =>
            turn.role === "user" ? (
              <div key={index} className="assistant-question">
                <p>{turn.text}</p>
                <button
                  type="button"
                  className="assistant-clear"
                  disabled={loading}
                  aria-label="Edit message and discard later messages"
                  title="Edit message"
                  onClick={() => {
                    setEditIndex(index);
                    setQuestion(turn.text);
                    input.current?.focus();
                  }}
                >
                  <Pencil size={15} aria-hidden="true" />
                </button>
              </div>
            ) : turn.role === "journey" && graph ? (
              <JourneyMessage
                key={index}
                journey={turn.result}
                goal={turn.goal}
                graph={graph}
                onOpenCitation={onOpenCitation}
                onShowJourney={onShowJourney}
                onCopy={copyText}
              />
            ) : turn.role === "journey-followup" ? (
              <div key={index} className="assistant-message">
                <p>{turn.text}</p>
                {turn.path && (
                  <button
                    className="text-link"
                    type="button"
                    onClick={() => onOpenCitation(turn.path!, turn.line ?? 1)}
                  >
                    {turn.path}:{turn.line ?? 1}
                  </button>
                )}
              </div>
            ) : turn.role === "assistant" ? (
              <div key={index} className="assistant-message">
                {turn.answer.message && (
                  <MarkdownLite text={turn.answer.message} />
                )}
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
                {graph && (
                  <EvidenceMap
                    answer={turn.answer}
                    graph={graph}
                    onOpen={onOpenCitation}
                  />
                )}
                <button
                  type="button"
                  className="assistant-clear"
                  aria-label="Copy answer"
                  title="Copy answer"
                  onClick={() =>
                    copyText(
                      [
                        ...(turn.answer.message ? [turn.answer.message] : []),
                        ...turn.answer.claims.map((claim) => claim.text),
                        ...turn.answer.uncertainties,
                      ].join("\n"),
                    )
                  }
                >
                  <Copy size={15} aria-hidden="true" />
                </button>
              </div>
            ) : null,
          )}
          {loading && progress && <p role="status">{progress}…</p>}
          {loading && draft && (
            <div className="assistant-message" aria-live="polite">
              <small>Draft · checking sources</small>
              <MarkdownLite text={draft} />
            </div>
          )}
        </div>
      )}
      {editIndex !== null && (
        <p className="assistant-meta">
          Editing a message. Sending replaces later messages.{" "}
          <button
            type="button"
            className="assistant-clear"
            onClick={() => {
              setEditIndex(null);
              setQuestion("");
            }}
          >
            Cancel edit
          </button>
        </p>
      )}
      {turns.length > 39 && (
        <p className="assistant-meta">
          Long conversation: recent messages and excerpts from older questions
          are included in context.
        </p>
      )}
      <form
        className="assistant-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="assistant-question" className="sr-only">
          Your question
        </label>
        <textarea
          ref={input}
          id="assistant-question"
          rows={1}
          maxLength={1000}
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value);
            event.currentTarget.style.height = "auto";
            event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 144)}px`;
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              void submit();
            }
          }}
          placeholder="Ask about the analyzed source…"
          required
          minLength={2}
        />
        <div className="composer-actions">
          {loading ? (
            <button
              className="composer-send"
              type="button"
              aria-label="Stop generation"
              onClick={cancel}
            >
              <Square size={14} aria-hidden="true" />
            </button>
          ) : (
            <button
              className="composer-send"
              type="submit"
              aria-label="Send message"
              disabled={
                loading ||
                question.trim().length < 2 ||
                (!authorized &&
                  classifyIntent(
                    question,
                    turns.some((turn) => turn.role === "journey"),
                  ) !== "journey-followup" &&
                  !(
                    /\bstatic\b/i.test(question) &&
                    classifyIntent(question, false) === "journey"
                  ))
              }
            >
              <ArrowUp size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
      <p role="status" aria-live="polite">
        {!loading && (error || copyStatus)}
      </p>
    </div>
  );
}
