import React, { useRef, useState } from "react";
import { Upload, Loader2, ChevronRight } from "lucide-react";
import { Wordmark } from "../components/Sidebar";
import { errorMessage } from "../lib/errors";

const STEPS = [
  ["Upload", "a CSV or Excel file. Columns are sorted into metrics, dates and labels automatically."],
  ["Ask", "in plain English, for example “which region has the highest sales?”"],
  ["Read", "an answer computed with pandas on the full file, with the rows and columns it used."],
];

export default function UploadSplash({ onFiles, onMongo, serverUnreachable, onRetry }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [showMongo, setShowMongo] = useState(false);
  const [uri, setUri] = useState("");
  const [collection, setCollection] = useState("");

  const upload = async (fileList) => {
    if (!fileList?.length || busy) return;
    const names = Array.from(fileList).map((f) => f.name).join(", ");
    setBusy(`Uploading and indexing ${names}`);
    setError("");
    try {
      await onFiles(fileList);
    } catch (e) {
      setError(errorMessage(e, "Upload failed."));
      setBusy("");
      inputRef.current.value = "";
    }
  };

  const connect = async (e) => {
    e.preventDefault();
    if (!uri.trim() || !collection.trim()) {
      setError("Enter both a connection string and a collection name.");
      return;
    }
    setBusy(`Loading ${collection.trim()}`);
    setError("");
    try {
      await onMongo(uri.trim(), collection.trim());
    } catch (err) {
      setError(errorMessage(err, "Could not connect to MongoDB."));
      setBusy("");
    }
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-6">
          <Wordmark />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-16 pt-14">
        <h1 className="font-serif text-[34px] font-medium leading-tight tracking-tight text-ink">
          Ask questions about a spreadsheet
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
          Every number in an answer is computed from your file. The language model only explains the result.
        </p>

        {serverUnreachable && (
          <div className="mt-8 flex items-center justify-between gap-4 rounded-md border border-danger-line bg-danger-soft px-4 py-3 text-[13px] text-danger">
            <span>Could not reach the server. It may still be waking up.</span>
            <button type="button" onClick={onRetry} className="btn-secondary h-7 shrink-0">
              Try again
            </button>
          </div>
        )}

        <div
          role="button"
          tabIndex={0}
          aria-label="Upload files"
          onClick={() => !busy && inputRef.current.click()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !busy) {
              e.preventDefault();
              inputRef.current.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            upload(e.dataTransfer.files);
          }}
          className={`mt-8 flex cursor-pointer flex-col items-center rounded-lg border border-dashed px-6 py-12 text-center transition-colors ${
            dragging ? "border-accent bg-accent-soft" : "border-line-strong bg-panel hover:border-faint"
          } ${busy ? "cursor-default" : ""}`}
        >
          {busy ? (
            <>
              <Loader2 size={20} className="animate-spin text-accent" />
              <p className="mt-3 text-[14px] font-medium text-ink">{busy}</p>
              <p className="mt-1 text-[13px] text-muted">
                This usually takes 10 to 30 seconds, longer if the server was asleep.
              </p>
            </>
          ) : (
            <>
              <Upload size={20} strokeWidth={1.75} className="text-muted" />
              <p className="mt-3 text-[14px] font-medium text-ink">
                Drop files here or <span className="text-accent underline underline-offset-2">choose files</span>
              </p>
              <p className="mt-1 text-[13px] text-faint">CSV, XLSX or XLS, up to 20 MB each</p>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => upload(e.target.files)}
          />
        </div>

        {error && (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            {error}
          </p>
        )}

        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowMongo((v) => !v)}
            aria-expanded={showMongo}
            className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink"
          >
            <ChevronRight size={14} className={`transition-transform ${showMongo ? "rotate-90" : ""}`} />
            Or load a MongoDB collection
          </button>
          {showMongo && (
            <form onSubmit={connect} className="mt-3 grid gap-3 rounded-md border border-line bg-panel p-4 sm:grid-cols-[1fr_200px_auto] sm:items-end">
              <label className="block">
                <span className="mb-1 block text-[12px] font-medium text-muted">Connection string</span>
                <input
                  className="input"
                  type="password"
                  autoComplete="off"
                  placeholder="mongodb+srv://..."
                  value={uri}
                  onChange={(e) => setUri(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[12px] font-medium text-muted">Collection</span>
                <input className="input" value={collection} onChange={(e) => setCollection(e.target.value)} />
              </label>
              <button type="submit" disabled={Boolean(busy)} className="btn-primary h-9">
                Load
              </button>
              <p className="text-[12px] text-faint sm:col-span-3">
                Reads up to 5,000 documents from the <span className="font-mono">nakeddata</span> database.
              </p>
            </form>
          )}
        </div>

        <ol className="mt-14 grid gap-6 border-t border-line pt-8 sm:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <p className="text-[12px] tabular-nums text-faint">{i + 1}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                <span className="font-medium text-ink">{title}</span> {text}
              </p>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
