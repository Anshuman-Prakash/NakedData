import React from "react";
import { NavLink } from "react-router-dom";
import { MessageSquare, Database, Clock, FileText, Trash2, Plus } from "lucide-react";
import { deleteFile } from "../api/client";

export default function Sidebar({ sessionFiles, activeFile, setActiveFile, setSessionFiles }) {
  const handleDelete = async (fname) => {
    await deleteFile(fname);
    const remaining = sessionFiles.filter(f => f.filename !== fname);
    setSessionFiles(remaining);
    if (activeFile === fname) setActiveFile(remaining[0]?.filename || null);
  };

  const navItem = (to, icon, label) => (
    <NavLink to={to} className={({ isActive }) =>
      `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors
      ${isActive ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800"}`}>
      {icon} {label}
    </NavLink>
  );

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col p-4 gap-2">
      <div className="mb-4">
        <h1 className="text-white font-bold text-lg">IntelliQuery</h1>
        <p className="text-slate-500 text-xs">Local · Private · Fast</p>
      </div>

      {navItem("/chat",    <MessageSquare size={16} />, "Chat")}
      {navItem("/schema",  <Database size={16} />,      "Schema")}
      {navItem("/history", <Clock size={16} />,          "History")}

      <div className="mt-6">
        <p className="text-slate-600 text-xs font-semibold uppercase tracking-wider mb-2 px-1">Loaded Datasets</p>
        <div className="space-y-1">
          {sessionFiles.map(f => (
            <div key={f.filename}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer text-sm transition-colors
                ${activeFile === f.filename ? "bg-slate-800 text-white" : "text-slate-400 hover:bg-slate-900 hover:text-white"}`}
              onClick={() => setActiveFile(f.filename)}>
              <FileText size={14} className="flex-shrink-0" />
              <span className="truncate flex-1">{f.filename.replace("mongo::", "🍃 ")}</span>
              <button onClick={(e) => { e.stopPropagation(); handleDelete(f.filename); }}
                className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity">
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}