import { FileText } from "lucide-react";
import type { Citation } from "../../types";

export default function CitationCard({ citation, index }: { citation: Citation; index: number }) {
  return (
    <div className="ledger-edge rounded-sm border border-ink-border bg-ink-panel px-3 py-2.5 pt-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-text-muted">
          <span className="font-mono text-[10px] text-seal-teal">S{index + 1}</span>
          <FileText size={12} />
          <span className="truncate text-[11px]">{citation.filename}</span>
        </div>
        {citation.page != null && (
          <span className="shrink-0 font-mono text-[10px] text-text-muted">p.{citation.page}</span>
        )}
      </div>
      <p className="mt-1.5 line-clamp-3 text-[12px] leading-relaxed text-text-muted">
        {citation.chunk_text}
      </p>
      <div className="mt-1.5 flex items-center gap-1">
        <div className="h-1 flex-1 rounded-full bg-ink-border">
          <div
            className="h-1 rounded-full bg-seal-teal"
            style={{ width: `${Math.round(citation.score * 100)}%` }}
          />
        </div>
        <span className="font-mono text-[9px] text-text-muted">{citation.score.toFixed(2)}</span>
      </div>
    </div>
  );
}