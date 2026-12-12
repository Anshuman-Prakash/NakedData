import React from "react";
import { Loader2 } from "lucide-react";

export function PageHeader({ title, description }) {
  return (
    <header className="mb-6">
      <h1 className="font-serif text-[26px] font-medium tracking-tight text-ink">{title}</h1>
      {description && <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">{description}</p>}
    </header>
  );
}

export function LoadingState({ label }) {
  return (
    <p className="flex items-center gap-2 py-10 text-[13px] text-muted">
      <Loader2 size={14} className="animate-spin text-accent" />
      {label}
    </p>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-danger-line bg-danger-soft px-4 py-3">
      <p className="text-[13px] text-danger">{message}</p>
      <button type="button" onClick={onRetry} className="btn-secondary h-7 shrink-0">
        Try again
      </button>
    </div>
  );
}

export function EmptyState({ children }) {
  return <p className="rounded-md border border-dashed border-line-strong px-4 py-10 text-center text-[13px] text-muted">{children}</p>;
}
