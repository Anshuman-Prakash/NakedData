import React, { useState, useRef } from "react";
import { uploadFiles, connectMongo } from "../api/client";
import { Upload, Database, FileText, AlertCircle, Loader2 } from "lucide-react";

export default function UploadSplash({ onUploaded }) {
  const [dragging, setDragging]   = useState(false);
  const [mongoURI, setMongoURI]   = useState("");
  const [mongoColl, setMongoColl] = useState("");
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState("");
  const fileRef = useRef();

  const handleFiles = async (files) => {
    setLoading(true); setError("");
    try {
      const fd = new FormData();
      Array.from(files).forEach(f => fd.append("files", f));
      const res = await uploadFiles(fd);
      onUploaded(res.data.uploaded);
    } catch (e) {
      setError(e.response?.data?.detail || "Upload failed");
    } finally { setLoading(false); }
  };

  const handleMongo = async () => {
    if (!mongoURI || !mongoColl) return setError("Both URI and collection name are required.");
    setLoading(true); setError("");
    try {
      const res = await connectMongo({ uri: mongoURI, collection: mongoColl });
      onUploaded([res.data]);
    } catch (e) {
      setError(e.response?.data?.detail || "MongoDB connection failed");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0f1117] px-4">
      <div className="mb-10 text-center">
        <h1 className="text-5xl font-bold text-white mb-3">IntelliQuery</h1>
        <p className="text-slate-400 text-lg">Drop a Dataset. Ask a Question. Get the Truth.</p>
      </div>

      {/* Drop Zone */}
      <div
        className={`w-full max-w-2xl border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all
          ${dragging ? "border-indigo-400 bg-indigo-950/30" : "border-slate-600 hover:border-slate-400 bg-slate-900/50"}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
        onClick={() => fileRef.current.click()}
      >
        <Upload className="mx-auto mb-4 text-indigo-400" size={48} />
        <p className="text-white text-xl font-semibold mb-2">Drag & Drop CSV or Excel files</p>
        <p className="text-slate-400">or click to browse — multiple files supported</p>
        <div className="flex justify-center gap-4 mt-4">
          {[".csv", ".xlsx", ".xls"].map(ext => (
            <span key={ext} className="px-3 py-1 bg-slate-800 rounded-full text-slate-300 text-sm flex items-center gap-1">
              <FileText size={12} /> {ext}
            </span>
          ))}
        </div>
        <input ref={fileRef} type="file" className="hidden" multiple accept=".csv,.xlsx,.xls"
          onChange={(e) => handleFiles(e.target.files)} />
      </div>

      {/* MongoDB Section */}
      <div className="w-full max-w-2xl mt-6 bg-slate-900/50 border border-slate-700 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Database size={20} className="text-green-400" />
          <span className="text-white font-semibold">Connect MongoDB Collection</span>
        </div>
        <div className="flex flex-col gap-3">
          <input
            className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            placeholder="mongodb://localhost:27017 or Atlas URI"
            value={mongoURI}
            onChange={e => setMongoURI(e.target.value)}
          />
          <input
            className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            placeholder="Collection name"
            value={mongoColl}
            onChange={e => setMongoColl(e.target.value)}
          />
          <button
            onClick={handleMongo}
            disabled={loading}
            className="bg-green-600 hover:bg-green-500 text-white font-semibold py-2 rounded-lg transition-colors"
          >
            Connect
          </button>
        </div>
      </div>

      {error && (
        <div className="w-full max-w-2xl mt-4 bg-red-950/50 border border-red-700 rounded-xl px-4 py-3 flex items-center gap-2 text-red-300">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {loading && (
        <div className="mt-6 flex items-center gap-3 text-slate-400">
          <Loader2 className="animate-spin" size={20} />
          <span>Processing dataset and generating embeddings…</span>
        </div>
      )}
    </div>
  );
}