import React, { useState } from "react";
import { Send } from "lucide-react";

const SUGGESTIONS = [
  "What are the top 5 products by revenue?",
  "Show monthly sales trend",
  "Which region has the highest average order value?",
  "What percentage of sales came from each category?",
  "Are there any outliers in the data?",
];

export default function InputBar({ onSend, disabled }) {
  const [value, setValue] = useState("");

  const send = () => {
    if (!value.trim() || disabled) return;
    onSend(value.trim());
    setValue("");
  };

  return (
    <div className="max-w-3xl mx-auto w-full">
      <div className="flex flex-wrap gap-2 mb-3">
        {SUGGESTIONS.map((s, i) => (
          <button key={i} onClick={() => { setValue(s); }}
            className="text-xs px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-full transition-colors">
            {s}
          </button>
        ))}
      </div>
      <div className="flex gap-3 items-end">
        <textarea
          className="flex-1 bg-slate-800 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-500 resize-none focus:outline-none focus:border-indigo-500 text-sm leading-relaxed"
          rows={2}
          placeholder="Ask anything about your dataset…"
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          disabled={disabled}
        />
        <button
          onClick={send}
          disabled={disabled || !value.trim()}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white p-3 rounded-xl transition-colors"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}