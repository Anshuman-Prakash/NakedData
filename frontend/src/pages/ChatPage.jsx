import React, { useState, useRef, useEffect } from "react";
import { askQuestion } from "../api/client";
import InputBar from "../components/InputBar";
import BarViz from "../components/charts/BarViz";
import LineViz from "../components/charts/LineViz";
import PieViz from "../components/charts/PieViz";
import { Bot, User, AlertCircle } from "lucide-react";

function renderMarkdown(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong class='text-indigo-300'>$1</strong>")
    .replace(/\n/g, "<br/>");
}

function ChartRenderer({ chart }) {
  if (!chart) return null;
  if (chart.type === "bar")  return <BarViz  chart={chart} />;
  if (chart.type === "line") return <LineViz chart={chart} />;
  if (chart.type === "pie")  return <PieViz  chart={chart} />;
  return null;
}

export default function ChatPage({ activeFile }) {
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Hello! I'm IntelliQuery. Ask me anything about your dataset.", chart: null }
  ]);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef();

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const sendMessage = async (question) => {
    setMessages(prev => [...prev, { role: "user", text: question, chart: null }]);
    setLoading(true);
    try {
      const res = await askQuestion({ question, active_file: activeFile });
      const { answer, chart, source } = res.data;
      setMessages(prev => [...prev, { role: "assistant", text: answer, chart, source }]);
    } catch (e) {
      const msg = e.response?.data?.detail || "Something went wrong.";
      setMessages(prev => [...prev, { role: "assistant", text: msg, chart: null, error: true }]);
    } finally { setLoading(false); }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0f1117]">
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6 scrollbar-thin">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "assistant" && (
              <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center flex-shrink-0 mt-1">
                <Bot size={16} />
              </div>
            )}
            <div className={`max-w-2xl ${msg.role === "user" ? "order-first" : ""}`}>
              <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed
                ${msg.role === "user"
                  ? "bg-indigo-600 text-white ml-auto max-w-sm"
                  : msg.error
                    ? "bg-red-950/60 border border-red-700 text-red-300"
                    : "bg-slate-800/80 border border-slate-700 text-slate-100"}`}>
                <span dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.text) }} />
              </div>
              {msg.source && (
                <p className="text-xs text-slate-500 mt-1 px-2">📎 {msg.source}</p>
              )}
              {msg.chart && (
                <div className="mt-3 bg-slate-900 border border-slate-700 rounded-xl p-4">
                  <ChartRenderer chart={msg.chart} />
                </div>
              )}
            </div>
            {msg.role === "user" && (
              <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0 mt-1">
                <User size={16} />
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center">
              <Bot size={16} />
            </div>
            <div className="bg-slate-800/80 border border-slate-700 rounded-2xl px-4 py-3">
              <span className="flex gap-1">
                {[0,1,2].map(i => (
                  <span key={i} className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce"
                    style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="border-t border-slate-800 p-4">
        <InputBar onSend={sendMessage} disabled={loading} />
      </div>
    </div>
  );
}