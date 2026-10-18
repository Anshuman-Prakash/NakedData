import React from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export default function LineViz({ chart }) {
  return (
    <div>
      <p className="text-slate-400 text-xs mb-3">{chart.title}</p>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={chart.data} margin={{ top: 4, right: 8, left: 0, bottom: 40 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey={chart.x} tick={{ fill: "#94a3b8", fontSize: 11 }} angle={-30} textAnchor="end" interval={0} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#e2e8f0" }} />
          <Line type="monotone" dataKey={chart.y} stroke="#6366f1" strokeWidth={2} dot={{ fill: "#6366f1", r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}