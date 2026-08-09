import ReactMarkdown from "react-markdown";
import VerificationSeal from "./VerificationSeal";

const preprocessContent = (content: string) => {
  if (!content) return "";
  // Match patterns like [S1], [s2], [Source 3], [source 4], [S 5]
  return content.replace(/\[(?:[sS]ource|[sS])\s*(\d+)\]/g, (_, num) => {
    return `[S${num}](cite:${num})`;
  });
};

const markdownComponents = {
  h1: ({ children }: any) => (
    <h1 className="text-xl md:text-2xl font-display font-semibold text-paper mt-5 mb-3 leading-normal border-b border-brass/10 pb-1">
      {children}
    </h1>
  ),
  h2: ({ children }: any) => (
    <h2 className="text-base md:text-lg font-display font-semibold text-brass mt-4 mb-2 leading-normal">
      {children}
    </h2>
  ),
  h3: ({ children }: any) => (
    <h3 className="text-sm md:text-base font-display font-semibold text-paper/95 mt-3.5 mb-1.5 leading-normal">
      {children}
    </h3>
  ),
  p: ({ children }: any) => (
    <p className="text-sm text-paper/85 leading-relaxed my-3 font-body">
      {children}
    </p>
  ),
  li: ({ children }: any) => (
    <li className="text-sm text-paper/80 leading-relaxed list-disc ml-5 my-2 font-body">
      {children}
    </li>
  ),
  ul: ({ children }: any) => (
    <ul className="my-2.5 space-y-1.5 list-none">{children}</ul>
  ),
  ol: ({ children }: any) => (
    <ol className="my-2.5 list-decimal ml-5 space-y-1.5 font-body">{children}</ol>
  ),
  strong: ({ children }: any) => (
    <strong className="font-semibold text-brass">{children}</strong>
  ),
  code: ({ children, ...props }: any) => (
    <code className="bg-[#0B1E22] px-1.5 py-0.5 rounded text-xs text-brass font-mono border border-brass/10" {...props}>
      {children}
    </code>
  ),
  pre: ({ children }: any) => (
    <pre className="bg-[#0B1E22] p-3 rounded-lg overflow-x-auto border border-brass/15 my-3 font-mono text-xs text-paper/90 leading-relaxed">
      {children}
    </pre>
  ),
  blockquote: ({ children }: any) => (
    <blockquote className="border-l-2 border-brass/50 pl-4 py-1 my-3 text-paper/70 italic font-serif">
      {children}
    </blockquote>
  ),
  a: ({ href, children }: any) => {
    if (href?.startsWith("cite:")) {
      const citeIndex = href.split(":")[1];
      return (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const el = document.getElementById(`citation-card-${citeIndex}`);
            if (el) {
              el.scrollIntoView({ behavior: "smooth", block: "center" });
              el.classList.remove("border-brass/15");
              el.classList.add("ring-2", "ring-brass", "bg-brass/20", "scale-[1.02]", "shadow-brass/20");
              setTimeout(() => {
                el.classList.remove("ring-2", "ring-brass", "bg-brass/20", "scale-[1.02]", "shadow-brass/20");
                el.classList.add("border-brass/15");
              }, 2000);
            }
          }}
          className="inline-flex items-center justify-center px-1.5 py-0.5 mx-0.5 rounded-md bg-brass/10 hover:bg-brass/25 hover:scale-105 active:scale-95 border border-brass/40 text-[10px] font-mono leading-none align-middle cursor-pointer font-bold text-brass transition-all duration-150 shadow-sm shadow-brass/5"
          title={`Click to focus Source S${citeIndex}`}
        >
          {children}
        </button>
      );
    }
    return (
      <a href={href} target="_blank" rel="noreferrer" className="text-brass hover:underline">
        {children}
      </a>
    );
  }
};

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

  const preprocessed = preprocessContent(message.content || "");

  return (
    <div className="flex justify-start w-full">
      <div className="max-w-[80%] w-full space-y-3">
        <div className="glass-panel rounded-xl rounded-tl-none px-6 py-4 border border-brass/10 shadow-lg">
          <div className="max-w-none text-paper/95 font-sans">
            <ReactMarkdown components={markdownComponents}>{preprocessed}</ReactMarkdown>
          </div>
          
          {/* Cited Sources Grid */}
          {message.citations && message.citations.length > 0 && (
            <div className="mt-5 pt-4 border-t border-brass/10 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] uppercase tracking-widest text-brass/60">
                  Source Materials Cited ({message.citations.length})
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {message.citations.map((c: any, i: number) => {
                  const citeNum = i + 1;
                  return (
                    <div
                      key={i}
                      id={`citation-card-${citeNum}`}
                      className="glass-card !p-4 !rounded-xl border border-brass/15 transition-all duration-300 hover:border-brass/35 hover:shadow-lg flex flex-col justify-between"
                    >
                      <div>
                        {/* Top Row: Citation Number, Filename & Verification Status */}
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono text-[9px] bg-brass/15 text-brass px-1.5 py-0.5 rounded font-bold border border-brass/25 shrink-0 shadow-sm">
                              S{citeNum}
                            </span>
                            <span className="text-xs font-mono truncate text-paper font-semibold" title={c.filename}>
                              {c.filename}
                            </span>
                            {c.page && (
                              <span className="text-[10px] text-paper/40 font-mono shrink-0">
                                · p.{c.page}
                              </span>
                            )}
                          </div>
                          {c.verification_status === "verified" ? (
                            <span className="text-[8px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider leading-none shrink-0 shadow-sm shadow-emerald-500/5">
                              Verified
                            </span>
                          ) : c.verification_status === "rejected" ? (
                            <span className="text-[8px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/30 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider leading-none shrink-0 shadow-sm shadow-rose-500/5">
                              Rejected
                            </span>
                          ) : (
                            <span className="text-[8px] font-mono text-paper/40 bg-paper/5 border border-paper/10 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider leading-none shrink-0">
                              Unverified
                            </span>
                          )}
                        </div>
                        
                        {/* Chunk Text Snippet */}
                        <p className="text-xs text-paper/70 leading-relaxed font-body italic mb-3 line-clamp-3">
                          "{c.chunk_text}"
                        </p>
                      </div>

                      {/* Progress Bar for match score */}
                      <div className="flex items-center gap-2 mt-auto">
                        <div className="h-1 flex-1 rounded-full bg-brass/10 overflow-hidden">
                          <div
                            className="h-full bg-brass/65 rounded-full"
                            style={{ width: `${Math.round((c.score || 0) * 100)}%` }}
                          />
                        </div>
                        <span className="font-mono text-[9px] text-brass/80 shrink-0 select-none">
                          Match: {Math.round((c.score || 0) * 100)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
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