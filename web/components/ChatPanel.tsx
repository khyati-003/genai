import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { AiMode, HealthStatus, ToolTraceEntry } from "../../shared/types";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "error";
  text: string;
  aiMode?: AiMode;
  model?: string | null;
  trace?: ToolTraceEntry[];
  warnings?: string[];
}

interface ChatPanelProps {
  messages: ChatMessage[];
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (message: string) => void;
  sending: boolean;
  loadingStatus: string;
  health: HealthStatus | null;
  prompts: string[];
}

const STATUS_LABEL: Record<string, string> = {
  ok: "ok",
  rejected: "blocked",
  failed: "failed",
};

export function ChatPanel({
  messages,
  draft,
  onDraftChange,
  onSend,
  sending,
  loadingStatus,
  health,
  prompts,
}: ChatPanelProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [detailsOpen, setDetailsOpen] = useState<string | null>(null);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, sending, loadingStatus]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const value = draft.trim();
    if (!value || sending) return;
    onSend(value);
    onDraftChange("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <section className="chat" aria-labelledby="chat-heading">
      <div className="chat__head">
        <div>
          <p className="eyebrow">Concierge</p>
          <h2 id="chat-heading">Plan by conversation</h2>
        </div>
        <span className="badge badge--quiet" title={health?.ollama.detail ?? "Checking Ollama"}>
          {health ? (health.ollama.reachable ? "Ollama online" : "Heuristic mode") : "Checking model"}
        </span>
      </div>

      <div className="chat__log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions text">
        {messages.length === 0 && (
          <div className="chat__intro">
            <p className="chat__intro-lead">
              Tell me the shape of the trip — a place, a month, a budget, a mood. I&apos;ll look up options and show
              exactly what the tools returned.
            </p>
            <ul className="chat__facts">
              <li>Prices come from the inventory, never from the model.</li>
              <li>Booking is a separate, confirmation-gated step.</li>
              <li>Demo data is labelled everywhere it appears.</li>
            </ul>
          </div>
        )}

        {messages.map((message) => (
          <article key={message.id} className={`bubble bubble--${message.role}`}>
            {message.role === "user" ? (
              <p>{message.text}</p>
            ) : message.role === "error" ? (
              <>
                <p className="bubble__label">Couldn&apos;t complete that</p>
                <p>{message.text}</p>
              </>
            ) : (
              <>
                <div className="bubble__meta">
                  <span className="bubble__label">
                    {message.aiMode === "ollama" ? `AI summary${message.model ? ` · ${message.model}` : ""}` : "Heuristic planner"}
                  </span>
                  {message.trace && message.trace.length > 0 && (
                    <button
                      type="button"
                      className="link-button"
                      aria-expanded={detailsOpen === message.id}
                      onClick={() => setDetailsOpen(detailsOpen === message.id ? null : message.id)}
                    >
                      {detailsOpen === message.id ? "Hide tool log" : "How this was answered"}
                    </button>
                  )}
                </div>
                <p>{message.text}</p>
                {detailsOpen === message.id && message.trace && (
                  <ul className="trace" aria-label="Tool call log">
                    {message.trace.map((entry, index) => (
                      <li key={`${entry.tool}-${index}`} className={`trace__row trace__row--${entry.status}`}>
                        <code>{entry.tool}</code>
                        <span>{STATUS_LABEL[entry.status] ?? entry.status}</span>
                        <span className="trace__summary">{entry.summary}</span>
                        <span className="trace__time">{entry.durationMs}ms</span>
                      </li>
                    ))}
                  </ul>
                )}
                {message.warnings && message.warnings.length > 0 && (
                  <ul className="bubble__warnings">
                    {message.warnings.map((warning, index) => (
                      <li key={index}>{warning}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </article>
        ))}

        {sending && (
          <div className="bubble bubble--assistant bubble--loading" aria-live="polite">
            <span className="typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <p>{loadingStatus}</p>
          </div>
        )}
      </div>

      {messages.length === 0 && (
        <div className="prompts" aria-label="Example requests">
          {prompts.map((prompt) => (
            <button key={prompt} type="button" className="chip" onClick={() => onSend(prompt)} disabled={sending}>
              {prompt}
            </button>
          ))}
        </div>
      )}

      <form className="composer" onSubmit={submit}>
        <label className="sr-only" htmlFor="chat-input">
          Describe your trip
        </label>
        <textarea
          id="chat-input"
          ref={inputRef}
          rows={2}
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="e.g. Four nights in Lisbon for two, food and design, under €200 a night"
          maxLength={1000}
          disabled={sending}
        />
        <div className="composer__foot">
          <span className="composer__hint">Enter to send · Shift+Enter for a new line</span>
          <button type="submit" className="button button--primary" disabled={sending || draft.trim().length === 0}>
            {sending ? "Planning…" : "Ask Meridian"}
          </button>
        </div>
      </form>
    </section>
  );
}
