import React, { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, NavLink } from "react-router-dom";
import UploadSplash from "./pages/UploadSplash";
import ChatPage from "./pages/ChatPage";
import DatasetPage from "./pages/DatasetPage";
import HistoryPage from "./pages/HistoryPage";
import Sidebar, { NAV_ITEMS, Wordmark } from "./components/Sidebar";
import ConnectingScreen from "./components/ConnectingScreen";
import { connectMongo, deleteFile, getSchema, uploadFiles } from "./api/client";
import { displayName } from "./lib/format";

function toFileList(schemaResponse) {
  return Object.entries(schemaResponse).map(([filename, info]) => ({
    filename,
    rows: info.rows,
    columns: info.columns,
    schema: info.schema,
  }));
}

export default function App() {
  const [files, setFiles] = useState([]);
  const [activeFile, setActiveFile] = useState(null);
  const [connection, setConnection] = useState("connecting");
  // Lives here rather than in ChatPage so the conversation survives switching tabs.
  const [exchanges, setExchanges] = useState([]);

  // The backend keeps uploaded files in memory, so after a page refresh they
  // are usually still there; restore them instead of showing the upload screen.
  const connect = useCallback(() => {
    setConnection("connecting");
    getSchema()
      .then((res) => {
        const restored = toFileList(res.data);
        setFiles(restored);
        setActiveFile(restored[0]?.filename ?? null);
        setConnection("ready");
      })
      .catch(() => setConnection("failed"));
  }, []);

  useEffect(() => {
    connect();
  }, [connect]);

  const mergeFiles = (incoming) => {
    setFiles((prev) => [...prev.filter((f) => !incoming.some((n) => n.filename === f.filename)), ...incoming]);
    setActiveFile(incoming[0]?.filename ?? null);
    setConnection("ready");
  };

  const addFiles = async (fileList) => {
    const form = new FormData();
    Array.from(fileList).forEach((f) => form.append("files", f));
    const res = await uploadFiles(form);
    mergeFiles(res.data.uploaded);
  };

  const addMongo = async (uri, collection) => {
    const res = await connectMongo({ uri, collection });
    mergeFiles([res.data]);
  };

  const removeFile = async (filename) => {
    await deleteFile(filename);
    const rest = files.filter((f) => f.filename !== filename);
    setFiles(rest);
    if (activeFile === filename) setActiveFile(rest[0]?.filename ?? null);
  };

  if (connection === "connecting") return <ConnectingScreen />;

  if (files.length === 0) {
    return (
      <UploadSplash
        onFiles={addFiles}
        onMongo={addMongo}
        serverUnreachable={connection === "failed"}
        onRetry={connect}
      />
    );
  }

  const active = files.find((f) => f.filename === activeFile) ?? files[0];

  return (
    <BrowserRouter>
      <div className="flex h-screen overflow-hidden">
        <Sidebar
          files={files}
          activeFile={active.filename}
          onSelect={setActiveFile}
          onRemove={removeFile}
          onAddFiles={addFiles}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileHeader files={files} active={active} onSelect={setActiveFile} />
          <main className="min-h-0 flex-1">
            <Routes>
              <Route path="/" element={<Navigate to="/ask" replace />} />
              <Route path="/chat" element={<Navigate to="/ask" replace />} />
              <Route path="/schema" element={<Navigate to="/columns" replace />} />
              <Route
                path="/ask"
                element={<ChatPage file={active} exchanges={exchanges} setExchanges={setExchanges} />}
              />
              <Route path="/columns" element={<DatasetPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="*" element={<Navigate to="/ask" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}

function MobileHeader({ files, active, onSelect }) {
  return (
    <header className="border-b border-line bg-side px-4 py-3 md:hidden">
      <div className="flex items-center justify-between gap-3">
        <Wordmark />
        <select
          value={active.filename}
          onChange={(e) => onSelect(e.target.value)}
          aria-label="Dataset"
          className="input h-8 max-w-[55%] truncate text-[13px]"
        >
          {files.map((f) => (
            <option key={f.filename} value={f.filename}>
              {displayName(f.filename)}
            </option>
          ))}
        </select>
      </div>
      <nav className="mt-3 flex gap-1">
        {NAV_ITEMS.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `rounded-md px-2.5 py-1 text-[13px] font-medium ${isActive ? "bg-panel text-accent" : "text-muted"}`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
