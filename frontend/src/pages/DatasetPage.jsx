import React, { useEffect, useState } from "react";
import { getSchema } from "../api/client";
import { Database, Tag } from "lucide-react";

const ROLE_COLORS = {
  revenue: "bg-green-900 text-green-300",
  cost: "bg-red-900 text-red-300",
  profit: "bg-emerald-900 text-emerald-300",
  quantity: "bg-blue-900 text-blue-300",
  date: "bg-yellow-900 text-yellow-300",
  region: "bg-purple-900 text-purple-300",
  category: "bg-pink-900 text-pink-300",
  product: "bg-orange-900 text-orange-300",
  customer: "bg-cyan-900 text-cyan-300",
  numeric: "bg-indigo-900 text-indigo-300",
  other: "bg-slate-800 text-slate-400",
};

export default function DatasetPage() {
  const [schema, setSchema] = useState({});

  useEffect(() => {
    getSchema().then(r => setSchema(r.data)).catch(() => {});
  }, []);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
        <Database size={24} className="text-indigo-400" /> Schema Inspector
      </h2>
      {Object.entries(schema).map(([fname, info]) => (
        <div key={fname} className="mb-8 bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-700 flex items-center justify-between">
            <h3 className="text-white font-semibold">{fname}</h3>
            <span className="text-slate-400 text-sm">{info.rows} rows · {info.columns.length} columns</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800">
                  {["Column", "Role", "Type", "Unique", "Nulls", "Samples"].map(h => (
                    <th key={h} className="text-left px-4 py-2 text-slate-500 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(info.schema.columns || {}).map(([col, meta]) => (
                  <tr key={col} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                    <td className="px-4 py-2 text-white font-mono">{col}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS[meta.role] || ROLE_COLORS.other}`}>
                        {meta.role}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-400 font-mono text-xs">{meta.dtype}</td>
                    <td className="px-4 py-2 text-slate-300">{meta.n_unique}</td>
                    <td className="px-4 py-2 text-slate-300">{meta.null_count}</td>
                    <td className="px-4 py-2 text-slate-400 text-xs">{meta.sample_values?.slice(0, 3).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {Object.keys(schema).length === 0 && (
        <p className="text-slate-500 text-center mt-20">No datasets loaded yet.</p>
      )}
    </div>
  );
}