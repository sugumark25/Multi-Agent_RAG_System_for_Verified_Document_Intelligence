import { useEffect, useState } from "react";
import { FileText, Database, RefreshCw } from "lucide-react";
import clsx from "clsx";
import * as api from "../lib/api";
import FileDropzone from "../components/FileDropzone";

const STATUS_STYLE = {
  processing: "text-seal-flagged bg-seal-flagged/10 border-seal-flagged/30",
  ready: "text-seal-verified bg-seal-verified/10 border-seal-verified/30",
  failed: "text-seal-correction bg-seal-correction/10 border-seal-correction/30",
};

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = () => {
    setRefreshing(true);
    api.listDocuments()
      .then(setDocuments)
      .catch(() => {})
      .finally(() => setRefreshing(false));
  };

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleUpload = async (file: File) => {
    setProgress(0);
    try {
      await api.uploadDocument(file, setProgress);
      refresh();
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-8 max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass/70">
            Ingestion Ledger
          </p>
          <h1 className="font-display text-2xl text-paper mt-0.5">
            Documents
          </h1>
        </div>
        <button 
          onClick={refresh}
          disabled={refreshing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-brass/10 border border-brass/25 text-brass text-xs font-mono hover:bg-brass/20 transition-all disabled:opacity-40"
        >
          <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
          Sync
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload Zone */}
        <div className="lg:col-span-1 space-y-4">
          <div className="glass-panel rounded-xl border border-brass/15 p-5 shadow-xl">
            <h3 className="font-display text-base text-paper mb-3">Upload PDF</h3>
            <FileDropzone onUpload={handleUpload} />

            {progress !== null && (
              <div className="mt-4 space-y-2">
                <div className="h-1.5 bg-[#152528] rounded-full overflow-hidden border border-brass/5">
                  <div
                    className="h-full bg-brass transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-[10px] text-paper/50 font-mono">
                  Ingesting file... {progress}%
                </p>
              </div>
            )}
          </div>

          <div className="glass-panel rounded-xl border border-brass/15 p-5 shadow-xl text-xs font-mono text-paper/50 leading-relaxed">
            <h4 className="text-brass font-semibold mb-2">Instructions</h4>
            <ul className="list-disc list-inside space-y-1.5">
              <li>Upload structured PDF manuals or reports.</li>
              <li>Files are chunked in sliding windows (max 300 tokens).</li>
              <li>Embeddings are created locally via BAAI/bge-small.</li>
              <li>Chunks are indexed inside the Qdrant database.</li>
            </ul>
          </div>
        </div>

        {/* Documents list */}
        <div className="lg:col-span-2">
          <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl space-y-4">
            <h3 className="font-display text-base text-paper flex items-center gap-2">
              <Database size={16} className="text-brass" /> Repository Ledger
            </h3>
            
            <div className="space-y-2.5">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3.5 rounded-lg bg-ink-100/35 border border-brass/10 hover:border-brass/25 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText size={18} className="text-brass shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-paper truncate pr-4">{doc.filename}</p>
                      <p className="text-xs text-paper/40 font-mono mt-0.5">
                        {doc.num_pages} pages · {doc.num_chunks} chunks · {new Date(doc.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={clsx(
                        "text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border",
                        doc.verification_status === "verified"
                          ? "text-seal-verified bg-seal-verified/10 border-seal-verified/30"
                          : doc.verification_status === "rejected"
                          ? "text-seal-correction bg-seal-correction/10 border-seal-correction/30"
                          : "text-paper/45 bg-paper/5 border-paper/10"
                      )}
                    >
                      {doc.verification_status || "unverified"}
                    </span>
                    <span
                      className={clsx(
                        "text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full border",
                        (STATUS_STYLE as any)[doc.status] || STATUS_STYLE.processing
                      )}
                    >
                      {doc.status}
                    </span>
                  </div>
                </div>
              ))}
              {documents.length === 0 && (
                <div className="text-center py-16">
                  <p className="text-sm text-paper/30 font-mono">
                    No files found in the document ledger.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}