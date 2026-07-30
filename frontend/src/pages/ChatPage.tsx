import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, MessageSquare, Loader2, Cpu } from "lucide-react";
import clsx from "clsx";
import * as api from "../lib/api";
import MessageBubble from "../components/MessageBubble";
import ChatInput from "../components/ChatInput";
import LedgerDrawer from "../components/LedgerDrawer";

export default function ChatPage() {
  const { chatId } = useParams();
  const navigate = useNavigate();

  const [chats, setChats] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [ledgerMessage, setLedgerMessage] = useState<any>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Fetch chats and documents on load
  useEffect(() => {
    api.listChats().then(setChats).catch(() => {});
    api.listDocuments()
      .then((docs) => {
        setDocuments(docs || []);
        // Auto-select all documents by default
        setSelectedDocIds((docs || []).map((d: any) => d.id));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (chatId) {
      api.getMessages(chatId).then(setMessages).catch(() => setMessages([]));
    } else {
      setMessages([]);
    }
  }, [chatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const startNewChat = async () => {
    const chat = await api.createChat("New chat");
    setChats((prev) => [chat, ...prev]);
    navigate(`/chat/${chat.id}`);
  };

  const handleDocumentToggle = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId]
    );
  };

  const send = async (question: string) => {
    let activeChatId = chatId;
    if (!activeChatId) {
      const chat = await api.createChat(question.slice(0, 48));
      setChats((prev) => [chat, ...prev]);
      activeChatId = chat.id;
      navigate(`/chat/${chat.id}`, { replace: true });
    }

    setMessages((prev) => [
      ...prev,
      { id: `tmp-${Date.now()}`, role: "user", content: question },
    ]);
    setSending(true);
    try {
      const result = await api.sendQuery(activeChatId, question, selectedDocIds);
      setMessages((prev) => [
        ...prev,
        {
          id: result.message_id,
          role: "assistant",
          content: result.answer,
          citations: result.citations,
          confidence: result.confidence,
          verified_claims: result.verified_claims,
          unsupported_claims: result.unsupported_claims,
          agent_trace: result.agent_trace,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            "The query pipeline could not complete this request. Please make sure the document store is seeded and Qdrant is running.",
          confidence: 0,
          verified_claims: 0,
          unsupported_claims: 0,
          agent_trace: [],
          citations: [],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="h-full flex relative overflow-hidden bg-[#071113]">
      {/* Background glow shape */}
      <div className="absolute top-1/4 right-1/3 w-96 h-96 bg-brass/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Left sidebar: Chat sessions */}
      <div className="w-60 shrink-0 border-r border-brass/15 bg-[#0B1E22]/65 backdrop-blur-md flex flex-col relative z-10">
        <div className="p-4 border-b border-brass/15">
          <button
            onClick={startNewChat}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-md bg-brass/10 border border-brass/25 text-brass hover:bg-brass/20 hover:scale-[1.01] transition-all text-xs font-mono font-bold"
          >
            <Plus size={14} /> New Conversation
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-2 space-y-1">
          {chats.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate(`/chat/${c.id}`)}
              className={clsx(
                "w-full text-left px-4 py-3 flex items-center gap-3 text-xs font-mono truncate transition-all border-l-2",
                c.id === chatId
                  ? "bg-brass/10 border-brass text-brass font-bold"
                  : "border-transparent text-paper/60 hover:text-paper hover:bg-paper/5"
              )}
            >
              <MessageSquare size={13} className="shrink-0" />
              <span className="truncate">{c.title}</span>
            </button>
          ))}
          {chats.length === 0 && (
            <p className="px-4 py-3 text-[10px] text-paper/30 font-mono">
              No conversations yet.
            </p>
          )}
        </div>
      </div>

      {/* Main chat workspace */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10 border-r border-brass/15">
        <header className="px-6 py-4 border-b border-brass/15 bg-[#0B1E22]/60 backdrop-blur-md flex items-center justify-between">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-brass/70">
              Multi-Agent RAG · Retrieve → Research → Verify → Cite
            </p>
            <h1 className="font-display text-lg text-paper mt-0.5 font-bold">
              Document Intelligence Workspace
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono text-paper/40">Scope:</span>
            <span className="text-[10px] font-mono font-bold text-brass px-2 py-0.5 bg-brass/10 border border-brass/25 rounded-full">
              {selectedDocIds.length} of {documents.length} Files Active
            </span>
          </div>
        </header>

        {/* Message history */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center text-paper/35 gap-3 p-6">
              <p className="font-display text-2xl text-paper/65 max-w-xl leading-normal">
                Every response is audited and fact-checked against your documents.
              </p>
              <p className="text-xs font-mono max-w-md leading-relaxed">
                Select target contexts in the panel on the right. Ask any query; the verifier agent will rewrite and cross-verify statement references.
              </p>
            </div>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} onOpenLedger={setLedgerMessage} />
          ))}
          {sending && (
            <div className="flex items-center gap-2 font-mono text-xs text-brass/70 animate-pulse bg-brass/5 border border-brass/10 p-3 rounded-lg w-max">
              <Loader2 size={13} className="animate-spin" />
              <span>Multi-Agent grid running: executing retrieve → research → verification audit…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Query Input */}
        <div className="px-6 pb-6 pt-2 bg-gradient-to-t from-[#071113] via-[#071113] to-transparent">
          <ChatInput onSend={send} disabled={sending} />
        </div>
      </div>

      {/* Right Sidebar: Context Scope Selector */}
      <div className="w-72 shrink-0 bg-[#0B1E22]/65 backdrop-blur-md flex flex-col relative z-10 justify-between">
        
        {/* Document Checklist */}
        <div className="p-5 flex-1 flex flex-col min-h-0">
          <div className="mb-4">
            <h3 className="font-display text-sm text-paper font-semibold">Retrieval Scope</h3>
            <p className="text-[10px] font-mono text-paper/40 leading-relaxed mt-1">
              Select specific files for context matching. Checked documents will populate search matrices.
            </p>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {documents.map((doc) => {
              const isChecked = selectedDocIds.includes(doc.id);
              return (
                <div
                  key={doc.id}
                  onClick={() => handleDocumentToggle(doc.id)}
                  className={clsx(
                    "p-3 rounded-lg border cursor-pointer transition-all flex items-start gap-3",
                    isChecked
                      ? "bg-brass/5 border-brass/35 hover:bg-brass/10"
                      : "bg-[#112225]/20 border-brass/5 hover:border-brass/15 text-paper/50"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}} // toggled by parent div click
                    className="w-3.5 h-3.5 mt-0.5 rounded border-brass/25 bg-ink text-brass focus:ring-0 outline-none cursor-pointer shrink-0"
                  />
                  <div className="min-w-0">
                    <p className={clsx("text-xs font-medium truncate leading-tight", isChecked ? "text-paper" : "text-paper/60")}>
                      {doc.filename}
                    </p>
                    <p className="text-[9px] font-mono text-paper/30 mt-1">
                      {doc.num_pages} pages · {doc.num_chunks} chunks
                    </p>
                  </div>
                </div>
              );
            })}
            {documents.length === 0 && (
              <p className="text-xs text-paper/30 font-mono py-8 text-center">
                No indexed files in repository.
              </p>
            )}
          </div>
        </div>

        {/* Fact-Checking Info Panel */}
        <div className="p-5 border-t border-brass/15 bg-brass/5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Cpu size={14} className="text-brass animate-pulse" />
            <span className="font-display text-xs text-paper font-semibold">Verifier State Grid</span>
          </div>
          <div className="space-y-2 text-[10px] font-mono">
            <div className="flex justify-between items-center text-paper/60">
              <span>Retriever Node:</span>
              <span className="text-seal-verified font-bold">ONLINE</span>
            </div>
            <div className="flex justify-between items-center text-paper/60">
              <span>Auditing Engine:</span>
              <span className="text-seal-verified font-bold">STANDBY</span>
            </div>
            <div className="flex justify-between items-center text-paper/60">
              <span>Citation Generator:</span>
              <span className="text-seal-verified font-bold">ACTIVE</span>
            </div>
          </div>
        </div>

      </div>

      {/* Ledger Audit Drawer */}
      {ledgerMessage && (
        <LedgerDrawer message={ledgerMessage} onClose={() => setLedgerMessage(null)} />
      )}
    </div>
  );
}