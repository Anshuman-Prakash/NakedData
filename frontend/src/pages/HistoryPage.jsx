import React, { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { getHistory } from "../api/client";
import AnswerText from "../components/AnswerText";
import { timeAgo } from "../lib/format";
import { errorMessage } from "../lib/errors";
import { PageHeader, LoadingState, ErrorState, EmptyState } from "../components/PageState";

const plain = (text) => text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\s+/g, " ");

export default function HistoryPage() {
  const [state, setState] = useState({ status: "loading", items: [], error: "" });
  const [open, setOpen] = useState(null);

  const load = useCallback(() => {
    setState({ status: "loading", items: [], error: "" });
    getHistory()
      .then((res) => setState({ status: "ready", items: res.data, error: "" }))
      .catch((e) => setState({ status: "error", items: [], error: errorMessage(e, "Could not load history.") }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <PageHeader
          title="History"
          description="The last 50 questions asked on this deployment, newest first. Select a row to read the full answer."
        />
        {state.status === "loading" && <LoadingState label="Loading history" />}
        {state.status === "error" && <ErrorState message={state.error} onRetry={load} />}
        {state.status === "ready" && state.items.length === 0 && (
          <EmptyState>No questions yet. Answers you get on the Ask page are saved here.</EmptyState>
        )}

        {state.items.length > 0 && (
          <div className="overflow-hidden rounded-md border border-line bg-panel">
            <table className="w-full table-fixed text-left text-[13px]">
              <thead className="bg-side">
                <tr className="border-b border-line text-[12px] text-muted">
                  <th className="w-8 px-2 py-2" />
                  <th className="w-[34%] px-3 py-2 font-medium">Question</th>
                  <th className="px-3 py-2 font-medium">Answer</th>
                  <th className="hidden w-[22%] px-3 py-2 font-medium lg:table-cell">Source</th>
                  <th className="w-24 px-3 py-2 text-right font-medium">Asked</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((item, i) => {
                  const expanded = open === i;
                  return (
                    <React.Fragment key={`${item.timestamp}-${i}`}>
                      <tr
                        tabIndex={0}
                        aria-expanded={expanded}
                        onClick={() => setOpen(expanded ? null : i)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setOpen(expanded ? null : i);
                          }
                        }}
                        className={`cursor-pointer border-b border-line align-top last:border-b-0 hover:bg-paper ${expanded ? "bg-paper" : ""}`}
                      >
                        <td className="px-2 py-2.5 text-faint">
                          <ChevronRight size={14} className={`transition-transform ${expanded ? "rotate-90" : ""}`} />
                        </td>
                        <td className="px-3 py-2.5 font-medium text-ink">{item.question}</td>
                        <td className="px-3 py-2.5 text-muted">
                          <span className="line-clamp-2">{plain(item.answer)}</span>
                        </td>
                        <td className="hidden truncate px-3 py-2.5 text-faint lg:table-cell" title={item.source}>
                          {item.source}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-faint">
                          {timeAgo(item.timestamp)}
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="border-b border-line bg-paper">
                          <td />
                          <td colSpan={4} className="px-3 pb-5 pt-1">
                            <AnswerText text={item.answer} />
                            {item.source && <p className="mt-3 text-[12px] text-faint">Source · {item.source}</p>}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
