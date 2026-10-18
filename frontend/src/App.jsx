import React, { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import UploadSplash from "./pages/UploadSplash";
import ChatPage from "./pages/ChatPage";
import DatasetPage from "./pages/DatasetPage";
import HistoryPage from "./pages/HistoryPage";
import Sidebar from "./components/Sidebar";

export default function App() {
  const [sessionFiles, setSessionFiles] = useState([]);
  const [activeFile, setActiveFile]     = useState(null);

  const hasFiles = sessionFiles.length > 0;

  if (!hasFiles) {
    return <UploadSplash onUploaded={(files) => { setSessionFiles(files); setActiveFile(files[0]?.filename || null); }} />;
  }

  return (
    <BrowserRouter>
      <div className="flex h-screen overflow-hidden">
        <Sidebar
          sessionFiles={sessionFiles}
          activeFile={activeFile}
          setActiveFile={setActiveFile}
          setSessionFiles={setSessionFiles}
        />
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="/"        element={<Navigate to="/chat" replace />} />
            <Route path="/chat"    element={<ChatPage activeFile={activeFile} />} />
            <Route path="/schema"  element={<DatasetPage />} />
            <Route path="/history" element={<HistoryPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}