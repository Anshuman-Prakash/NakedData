import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { askQuestion } from "../api/client";
import InputBar from "../components/InputBar";
import AnswerText from "../components/AnswerText";
import ChartView from "../components/charts/ChartView";
import { displayName } from "../lib/format";
import { errorMessage } from "../lib/errors";
import { suggestQuestions } from "../lib/suggestions";

const SLOW_AFTER_MS = 10_000;

export default function ChatPage({ file, exchanges, setExchanges }) {
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const busy = exchanges.some((e) => e.status === "pending");
  const name = displayName(file.filename);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [exchanges]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const update = (id, patch) => setExchanges((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const ask = async (question) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setExchanges((prev) => [...prev, { id, question, dataset: file.filename, status: "pending" }]);
    try {
      const res = await askQuestion({ question, active_file: file.filename });
      update(id, { status: "done", answer: res.data.answer, chart: res.data.chart, source: res.data.source });
    } catch (e) {
      update(id, { status: "error", error: errorMessage(e, "Could not get an answer.") });
    }
  };

  const retry = (exchange) => {
    setExchanges((prev) => prev.filter((x) => x.id !== exchange.id));
    ask(exchange.question);
  };

  return (
    <div className="flex h-full flex-col">
      {exchanges.length > 0 && (
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-6">
          <p className="truncate text-[13px] text-muted">
            Asking about <span className="font-medium text-ink">{name}</span>
          </p>
          <button
            type="button"
            onClick={() => setExchanges([])}
            disabled={busy}
            className="text-[13px] text-muted hover:text-ink disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6">
          {exchanges.length === 0 ? (
            <EmptyState file={file} name={name} onAsk={ask} />
          ) : (
            exchanges.map((x) => <Exchange key={x.id} exchange={x} onRetry={retry} />)
          )}
          <div ref={bottomRef} className="h-6" />
        </div>
      </div>

      <div className="shrink-0 border-t border-line bg-paper">
        <div className="mx-auto max-w-3xl px-6 py-4">
          <InputBar ref={inputRef} onSend={ask} busy={busy} placeholder={`Ask about ${name}`} />
        </div>
      </div>
    </div>
  );
}

function EmptyState({ file, name, onAsk }) {
  const suggestions = suggestQuestions(file.schema);
  return (
    <div className="py-12">
      <p className="label-caps">Dataset</p>
      <h1 className="mt-1 break-words font-serif text-[30px] font-medium leading-tight tracking-tight">{name}</h1>
      <p className="mt-2 text-[14px] tabular-nums text-muted">
        {file.rows.toLocaleString()} rows, {file.columns.length} columns
      </p>

      {suggestions.length > 0 && (
        <>
          <p className="label-caps mb-2 mt-10">Questions this file can answer</p>
          <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-panel">
            {suggestions.map((q) => (
              <li key={q}>
                <button
                  type="button"
                  onClick={() => onAsk(q)}
                  className="group flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left text-[14px] text-ink transition-colors hover:bg-side"
                >
                  {q}
                  <ArrowRight size={14} className="shrink-0 text-faint transition-colors group-hover:text-accent" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Exchange({ exchange, onRetry }) {
  return (
    <article className="border-b border-line py-7 last:border-b-0">
      <h2 className="text-[16px] font-semibold leading-snug text-ink">{exchange.question}</h2>

      {exchange.status === "pending" && <Pending />}

      {exchange.status === "error" && (
        <div className="mt-3 flex items-start justify-between gap-4 rounded-md border border-danger-line bg-danger-soft px-4 py-3">
          <p className="text-[13px] text-danger">{exchange.error}</p>
          <button type="button" onClick={() => onRetry(exchange)} className="btn-secondary h-7 shrink-0">
            Try again
          </button>
        </div>
      )}

      {exchange.status === "done" && (
        <div className="mt-3 space-y-4">
          <AnswerText text={exchange.answer} />
          {exchange.chart && <ChartView chart={exchange.chart} />}
          {exchange.source && (
            <p className="text-[12px] tabular-nums text-faint">
              <span className="text-muted">Source</span> &middot; {exchange.source}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

function Pending() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="mt-3 text-[13px] text-muted">
      <p className="flex items-center gap-2">
        <Loader2 size={14} className="animate-spin text-accent" />
        Computing the answer
      </p>
      {slow && (
        <p className="mt-1 text-faint">Still working. If the server was idle, it can take up to a minute to wake up.</p>
      )}
    </div>
  );
}
