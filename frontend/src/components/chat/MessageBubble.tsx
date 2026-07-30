import type { ChatMessage } from "../../types";
import ConfidenceRing from "./ConfidenceRing";
import AgentPipeline from "./AgentPipeline";
import CitationCard from "./CitationCard";

export default function MessageBubble({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-xl rounded-sm bg-seal-teal/10 px-4 py-3 text-sm text-text-primary">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="ledger-edge max-w-3xl rounded-sm border border-ink-border bg-ink-panel px-5 pt-4 pb-4">
        <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-text-primary">
          {message.content}
        </p>
      </div>

      {message.agent_trace && message.agent_trace.length > 0 && (
        <AgentPipeline trace={message.agent_trace} />
      )}

      <div className="flex flex-wrap items-start gap-4">
        {message.confidence != null && (
          <ConfidenceRing
            confidence={message.confidence}
            verifiedClaims={message.verified_claims || 0}
            unsupportedClaims={message.unsupported_claims || 0}
          />
        )}
        {message.citations && message.citations.length > 0 && (
          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
            {(message.citations ?? []).map((c, i) => (
              <CitationCard key={i} citation={c} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}