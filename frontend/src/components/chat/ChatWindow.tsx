import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import MessageBubble from "./MessageBubble";
import AgentPipeline from "./AgentPipeline";
import { chatApi } from "../../services/api";
import type { ChatMessage } from "../../types";

interface Props {
  chatId: string;
  initialMessages: ChatMessage[];
}

export default function ChatWindow({ chatId, initialMessages }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMessages(initialMessages), [initialMessages]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const question = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: "user", content: question }]);
    setLoading(true);
    try {
      const res = await chatApi.query(chatId, question);
      setMessages((prev) => [
        ...prev,
        {
          id: res.data.message_id,
          role: "assistant",
          content: res.data.answer,
          citations: res.data.citations,
          confidence: res.data.confidence,
          verified_claims: res.data.verified_claims,
          unsupported_claims: res.data.unsupported_claims,
          agent_trace: res.data.agent_trace,
        },
      ]);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            detail ||
            "The query pipeline could not complete. Check that the backend, Qdrant, and your API key are configured, then try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-6 overflow-y-auto px-8 py-6">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center text-text-muted">
            <p className="font-display text-lg text-text-primary">Ask your documents anything</p>
            <p className="mt-1 max-w-sm text-sm">
              Every answer is checked against your uploaded sources before it reaches you —
              unsupported claims get flagged and rewritten automatically.
            </p>
          </div>
        )}
        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}
        {loading && <AgentPipeline running trace={[]} />}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-ink-border px-8 py-4">
        <div className="flex items-center gap-3 rounded-sm border border-ink-border bg-ink-panel px-4 py-2.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Ask a question about your documents…"
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <button
            onClick={handleSend}
            disabled={loading}
            className="flex h-8 w-8 items-center justify-center rounded-sm bg-seal-teal/15 text-seal-teal transition-colors hover:bg-seal-teal/25 disabled:opacity-40"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}