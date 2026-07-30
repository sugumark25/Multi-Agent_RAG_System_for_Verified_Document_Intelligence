import ReactMarkdown from "react-markdown";
import VerificationSeal from "./VerificationSeal";

export default function MessageBubble({ message, onOpenLedger }: any) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end w-full">
        <div className="max-w-[70%] bg-brass/10 border border-brass/30 rounded-xl rounded-tr-none px-4 py-3 text-sm text-paper font-mono shadow-md">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start w-full">
      <div className="max-w-[80%] w-full space-y-2">
        <div className="glass-panel rounded-xl rounded-tl-none px-5 py-4 border border-brass/10 shadow-lg">
          <div className="prose prose-invert prose-sm max-w-none text-paper/90 leading-relaxed font-sans">
            <ReactMarkdown>{message.content || ""}</ReactMarkdown>
          </div>
        </div>
        <div className="flex justify-start">
          <VerificationSeal
            confidence={message.confidence}
            verifiedClaims={message.verified_claims}
            unsupportedClaims={message.unsupported_claims}
            onClick={() => onOpenLedger(message)}
          />
        </div>
      </div>
    </div>
  );
}