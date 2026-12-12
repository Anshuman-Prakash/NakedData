import React, { useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { MessageSquare, Table2, Clock, Plus, X, Loader2 } from "lucide-react";
import { displayName } from "../lib/format";
import { errorMessage } from "../lib/errors";

export const NAV_ITEMS = [
  { to: "/ask", label: "Ask", Icon: MessageSquare },
  { to: "/columns", label: "Columns", Icon: Table2 },
  { to: "/history", label: "History", Icon: Clock },
];

export function Wordmark() {
  return <span className="font-serif text-[19px] font-semibold tracking-tight text-ink">NakedData</span>;
}

export default function Sidebar({ files, activeFile, onSelect, onRemove, onAddFiles }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const addFiles = async (fileList) => {
    if (!fileList?.length) return;
    setUploading(true);
    setError("");
    try {
      await onAddFiles(fileList);
    } catch (e) {
      setError(errorMessage(e, "Upload failed."));
    } finally {
      setUploading(false);
      inputRef.current.value = "";
    }
  };

  const remove = async (filename) => {
    setError("");
    try {
      await onRemove(filename);
    } catch (e) {
      setError(errorMessage(e, "Could not remove the file."));
    }
  };

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-side md:flex">
      <div className="px-5 pb-4 pt-5">
        <Wordmark />
      </div>

      <nav className="space-y-0.5 px-3">
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors ${
                isActive ? "bg-panel text-accent shadow-[0_0_0_1px_#E4E2DC]" : "text-muted hover:bg-panel/60 hover:text-ink"
              }`
            }
          >
            <Icon size={15} strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-7 flex items-center justify-between px-5">
        <span className="label-caps">Datasets</span>
        <span className="text-[11px] tabular-nums text-faint">{files.length}</span>
      </div>

      <ul className="mt-2 space-y-0.5 overflow-y-auto px-3">
        {files.map((f) => {
          const active = f.filename === activeFile;
          return (
            <li key={f.filename} className="group relative">
              <button
                type="button"
                onClick={() => onSelect(f.filename)}
                className={`w-full rounded-md border-l-2 py-1.5 pl-2.5 pr-7 text-left transition-colors ${
                  active ? "border-accent bg-panel" : "border-transparent hover:bg-panel/60"
                }`}
              >
                <span className={`block truncate text-[13px] ${active ? "font-medium text-ink" : "text-muted"}`}>
                  {displayName(f.filename)}
                </span>
                <span className="block text-[11px] tabular-nums text-faint">
                  {f.rows.toLocaleString()} rows · {f.columns.length} columns
                </span>
              </button>
              <button
                type="button"
                onClick={() => remove(f.filename)}
                aria-label={`Remove ${displayName(f.filename)}`}
                className="absolute right-1.5 top-2 rounded p-1 text-faint opacity-0 transition-opacity hover:bg-side hover:text-danger focus:opacity-100 group-hover:opacity-100"
              >
                <X size={13} />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="px-3 pt-2">
        <button
          type="button"
          onClick={() => inputRef.current.click()}
          disabled={uploading}
          className="flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-[13px] text-muted transition-colors hover:bg-panel/60 hover:text-ink disabled:opacity-60"
        >
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          {uploading ? "Uploading..." : "Add a file"}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
        {error && <p className="mt-2 px-2.5 text-[12px] leading-snug text-danger">{error}</p>}
      </div>

      <p className="mt-auto px-5 pb-5 pt-6 text-[11px] leading-relaxed text-faint">
        Files are held in server memory and cleared when the free server sleeps.
      </p>
    </aside>
  );
}
