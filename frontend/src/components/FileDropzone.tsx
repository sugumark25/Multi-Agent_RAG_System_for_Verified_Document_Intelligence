import { useCallback, useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import clsx from "clsx";

export default function FileDropzone({ onUpload }) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  const handleFiles = useCallback(
    (files) => {
      const file = files?.[0];
      if (!file) return;
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        alert("Only PDF files are supported right now.");
        return;
      }
      onUpload(file);
    },
    [onUpload]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={clsx(
        "border border-dashed rounded-sm p-10 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors",
        dragging
          ? "border-brass bg-brass/10"
          : "border-brass/30 hover:border-brass/60 bg-ink-100"
      )}
    >
      <UploadCloud size={26} className="text-brass" strokeWidth={1.5} />
      <p className="text-sm text-paper">
        Drop a PDF here, or click to browse
      </p>
      <p className="text-xs text-paper/40 font-mono">
        Ingested chunk-by-chunk, embedded, and indexed for retrieval
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}