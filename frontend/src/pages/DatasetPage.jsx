import React, { useCallback, useEffect, useState } from "react";
import { getSchema } from "../api/client";
import { displayName } from "../lib/format";
import { errorMessage } from "../lib/errors";
import { PageHeader, LoadingState, ErrorState, EmptyState } from "../components/PageState";

const METRIC_ROLES = new Set(["revenue", "cost", "profit", "quantity", "rating", "numeric"]);
const LABEL_ROLES = new Set(["region", "category", "product", "customer", "status", "label"]);

function roleKind(role) {
  if (METRIC_ROLES.has(role)) return { name: "Metric", dot: "bg-accent" };
  if (role === "date") return { name: "Date", dot: "bg-amber-text" };
  if (LABEL_ROLES.has(role)) return { name: "Label", dot: "bg-muted" };
  if (role === "id") return { name: "Identifier", dot: "bg-line-strong" };
  return { name: "Other", dot: "bg-line-strong" };
}

export default function DatasetPage() {
  const [state, setState] = useState({ status: "loading", data: null, error: "" });

  const load = useCallback(() => {
    setState({ status: "loading", data: null, error: "" });
    getSchema()
      .then((res) => setState({ status: "ready", data: res.data, error: "" }))
      .catch((e) => setState({ status: "error", data: null, error: errorMessage(e, "Could not load the columns.") }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const entries = state.data ? Object.entries(state.data) : [];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <PageHeader
          title="Columns"
          description="How each column was read. Metrics can be summed, averaged and ranked; labels are used to group them; dates drive trends."
        />
        {state.status === "loading" && <LoadingState label="Loading columns" />}
        {state.status === "error" && <ErrorState message={state.error} onRetry={load} />}
        {state.status === "ready" && entries.length === 0 && (
          <EmptyState>No files are loaded. The server may have restarted; upload the file again.</EmptyState>
        )}
        <div className="space-y-10">
          {entries.map(([filename, info]) => (
            <ColumnTable key={filename} filename={filename} info={info} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ColumnTable({ filename, info }) {
  const columns = Object.entries(info.schema.columns || {});
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-ink">{displayName(filename)}</h2>
        <span className="text-[12px] tabular-nums text-faint">
          {info.rows.toLocaleString()} rows · {columns.length} columns
        </span>
      </div>
      <div className="overflow-x-auto rounded-md border border-line bg-panel">
        <table className="w-full text-left text-[13px]">
          <thead className="sticky top-0 bg-side">
            <tr className="border-b border-line text-[12px] text-muted">
              <th className="px-4 py-2 font-medium">Column</th>
              <th className="px-4 py-2 font-medium">Read as</th>
              <th className="px-4 py-2 font-medium">Type</th>
              <th className="px-4 py-2 text-right font-medium">Distinct</th>
              <th className="px-4 py-2 text-right font-medium">Missing</th>
              <th className="px-4 py-2 font-medium">Examples</th>
            </tr>
          </thead>
          <tbody>
            {columns.map(([name, meta]) => {
              const kind = roleKind(meta.role);
              return (
                <tr key={name} className="border-b border-line last:border-b-0 hover:bg-paper">
                  <td className="whitespace-nowrap px-4 py-2 font-medium text-ink">{name}</td>
                  <td className="whitespace-nowrap px-4 py-2">
                    <span className="inline-flex items-center gap-1.5 text-ink">
                      <span className={`h-1.5 w-1.5 rounded-full ${kind.dot}`} />
                      {kind.name}
                    </span>
                    {!["numeric", "label", "date", "id", "other"].includes(meta.role) && (
                      <span className="ml-1.5 text-faint">{meta.role}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-[12px] text-muted">{meta.dtype}</td>
                  <td className="px-4 py-2 text-right text-muted">{meta.n_unique.toLocaleString()}</td>
                  <td className={`px-4 py-2 text-right ${meta.null_count > 0 ? "text-amber-text" : "text-faint"}`}>
                    {meta.null_count.toLocaleString()}
                  </td>
                  <td className="max-w-[280px] truncate px-4 py-2 text-muted" title={meta.sample_values?.join(", ")}>
                    {meta.sample_values?.slice(0, 3).join(", ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
