import React from "react";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";

const COLORS = ["#6366f1","#22d3ee","#f59e0b","#10b981","#f43f5e","#a78bfa","#fb923c","#34d399"];

export default function PieViz({ chart }) {
  return (
    <div>
      <p className="text-slate-400 text-xs mb-3">{chart.title}</p>
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie data={chart.data} dataKey={chart.valueKey} nameKey={chart.nameKey}
            cx="50%" cy="50%" outerRadius={90} label={({ name, value }) => `${name}: ${value}%`}
            labelLine={{ stroke: "#475569" }}>
            {chart.data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#e2e8f0" }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}