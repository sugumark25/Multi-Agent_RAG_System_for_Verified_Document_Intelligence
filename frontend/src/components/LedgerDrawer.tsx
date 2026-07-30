import { X, ArrowRight } from "lucide-react";
import clsx from "clsx";

const AGENT_LABEL: Record<string, string> = {
  Retriever: "Retrieved",
  Research: "Drafted",
  Verification: "Verified",
  Correction: "Corrected",
  Citation: "Cited",
};

function StatusDot({ status }: { status: string }) {
  return (
    <span
      className={clsx(
        "w-2.5 h-2.5 rounded-full shrink-0",
        status === "pass" && "bg-seal-verified",
        status === "fail" && "bg-seal-correction",
        status === "skipped" && "bg-ledger-muted/40"
      )}
    />
  );
}

interface LedgerDrawerProps {
  message: any;
  onClose: () => void;
}

export default function LedgerDrawer({ message, onClose }: LedgerDrawerProps) {
  if (!message) return null;
  const trace = message.agent_trace || [];
  const citations = message.citations || [];

  return (
    <aside className="w-[380px] shrink-0 bg-paper text-ledger-text border-l border-brass/30 flex flex-col h-full">
      <div className="flex items-center justify-between px-5 py-4 border-b border-ledger-muted/20">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ledger-muted">
            Case File
          </p>
          <h2 className="font-display text-lg">Verification Ledger</h2>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-sm hover:bg-ledger-muted/10"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-8">
        {/* Agent trace — a stamped chain of custody for the answer */}
        <section>
          <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-ledger-muted mb-3">
            Agent Trace
          </h3>
          <ol className="relative border-l border-ledger-muted/25 pl-4 space-y-4">
            {trace.map((step: any, i: number) => (
              <li key={i} className="relative">
                <span className="absolute -left-[21px] top-1">
                  <StatusDot status={step.status} />
                </span>
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-medium">
                    {AGENT_LABEL[step.agent] || step.agent}
                  </p>
                  <span className="font-mono text-[11px] text-ledger-muted">
                    {step.latency_ms}ms
                  </span>
                </div>
                {step.detail && (
                  <p className="text-xs text-ledger-muted mt-0.5 leading-snug">
                    {step.detail}
                  </p>
                )}
              </li>
            ))}
            {trace.length === 0 && (
              <p className="text-xs text-ledger-muted">No trace recorded.</p>
            )}
          </ol>
        </section>

        {/* Source citations */}
        <section>
          <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-ledger-muted mb-3">
            Cited Sources ({citations.length})
          </h3>
          <div className="space-y-3">
            {citations.map((c: any, i: number) => (
              <div
                key={i}
                className="border border-ledger-muted/20 rounded-sm p-3 bg-paper-dim"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs font-semibold truncate pr-2 flex items-center gap-1.5">
                    <span className="truncate">{c.filename}</span>
                    {c.page ? (
                      <span className="text-ledger-muted font-normal shrink-0">
                        {" "}
                        · p.{c.page}
                      </span>
                    ) : null}
                    {c.verification_status === "verified" ? (
                      <span className="text-[8px] font-mono text-seal-verified bg-seal-verified/10 border border-seal-verified/35 px-1 py-0.5 rounded uppercase font-bold tracking-wider leading-none shrink-0">
                        Verified
                      </span>
                    ) : c.verification_status === "rejected" ? (
                      <span className="text-[8px] font-mono text-seal-correction bg-seal-correction/10 border border-seal-correction/35 px-1 py-0.5 rounded uppercase font-bold tracking-wider leading-none shrink-0">
                        Rejected
                      </span>
                    ) : (
                      <span className="text-[8px] font-mono text-ledger-muted bg-ledger-muted/5 border border-ledger-muted/25 px-1 py-0.5 rounded uppercase font-bold tracking-wider leading-none shrink-0">
                        Unverified
                      </span>
                    )}
                  </p>
                  <span className="font-mono text-[10px] text-brass shrink-0">
                    {c.score?.toFixed?.(2) ?? c.score}
                  </span>
                </div>
                <p className="text-xs text-ledger-muted leading-snug line-clamp-4">
                  {c.chunk_text}
                </p>
              </div>
            ))}
            {citations.length === 0 && (
              <p className="text-xs text-ledger-muted">No sources cited.</p>
            )}
          </div>
        </section>

        {message.unsupported_claims > 0 && (
          <div className="flex items-start gap-2 p-3 bg-seal-flagged/10 border border-seal-flagged/30 rounded-sm">
            <ArrowRight size={14} className="text-seal-flagged mt-0.5 shrink-0" />
            <p className="text-xs text-seal-flagged leading-snug">
              {message.unsupported_claims} claim(s) could not be fully grounded
              in the retrieved sources and were flagged by the Verification
              Agent.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}