import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  BarChart2,
} from "lucide-react";
import BarViz from "../charts/BarViz";
import LineViz from "../charts/LineViz";
import PieViz from "../charts/PieViz";
import { fmt } from "../../utils/helpers.jsx";

export default function AIMessage({ msg, dark }) {
  if (!msg.chartType) {
    return (
      <div className="flex gap-3 mb-6 animate-slideInLeft">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shrink-0 mt-0.5 shadow-md">
          <Sparkles size={14} className="text-white" />
        </div>
        <div className="max-w-xl">
          <div className="bg-white dark:bg-slate-800 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm border border-slate-100 dark:border-slate-700">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{fmt(msg.insight)}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 mb-8 animate-slideInLeft">
      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shrink-0 mt-0.5 shadow-md">
        <Sparkles size={14} className="text-white" />
      </div>

      <div className="flex-1 max-w-2xl space-y-3">
        <div className="bg-white dark:bg-slate-800 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm border border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="text-xs font-semibold uppercase tracking-widest text-indigo-500">Insight</span>
            {msg.delta && (
              <span
                className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full ${
                  msg.delta.positive
                    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                    : "bg-red-50 text-red-500 dark:bg-red-900/30 dark:text-red-400"
                }`}
              >
                {msg.delta.positive ? (
                  <TrendingUp size={10} className="inline mr-0.5" />
                ) : (
                  <TrendingDown size={10} className="inline mr-0.5" />
                )}
                {msg.delta.value}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{fmt(msg.insight)}</p>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl px-5 py-4 shadow-sm border border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2 mb-3">
            <BarChart2 size={13} className="text-indigo-500" />
            <span className="text-xs font-semibold uppercase tracking-widest text-indigo-500">Visualization</span>
          </div>
          {msg.chartType === "bar" && <BarViz data={msg.chartData} dark={dark} />}
          {msg.chartType === "line" && <LineViz data={msg.chartData} dark={dark} />}
          {msg.chartType === "pie" && <PieViz data={msg.chartData} dark={dark} />}
        </div>

        {msg.metrics?.length > 0 && (
          <div className="bg-slate-50 dark:bg-slate-700/40 rounded-2xl px-5 py-4 shadow-sm border border-slate-100 dark:border-slate-700">
            <div className="text-xs font-semibold uppercase tracking-widest text-violet-500 mb-3">
              Metrics
            </div>
            <div className="grid gap-2">
              {msg.metrics.map((metric, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 font-mono"
                >
                  {metric}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
