import React, { useEffect, useState } from "react";
import { getHistory } from "../api/client";
import { Clock, MessageSquare } from "lucide-react";

export default function HistoryPage() {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    getHistory().then(r => setHistory(r.data)).catch(() => {});
  }, []);

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
        <Clock size={24} className="text-indigo-400" /> Query History
      </h2>
      {history.length === 0 && (
        <p className="text-slate-500 text-center mt-20">No past queries yet.</p>
      )}
      <div className="space-y-4">
        {history.map((item, i) => (
          <div key={i} className="bg-slate-900 border border-slate-700 rounded-xl p-4">
            <div className="flex items-start gap-3 mb-2">
              <MessageSquare size={16} className="text-indigo-400 mt-1 flex-shrink-0" />
              <p className="text-white font-medium">{item.question}</p>
            </div>
            <p className="text-slate-400 text-sm ml-7 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: item.answer.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br/>") }} />
            {item.source && <p className="text-xs text-slate-600 mt-2 ml-7">📎 {item.source}</p>}
            <p className="text-xs text-slate-700 mt-1 ml-7">{item.timestamp}</p>
          </div>
        ))}
      </div>
    </div>
  );
}