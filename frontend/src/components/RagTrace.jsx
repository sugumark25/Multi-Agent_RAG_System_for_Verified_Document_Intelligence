import { ArrowDown, BrainCircuit, Check, CircleHelp, FileText, GitBranch, Network, Search, ShieldCheck, Sparkles, Workflow, X } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../api/client";
import { friendly, latency, percent, saveDocument, tone } from "../utils/format";
import { Notice, Status } from "./UI";

const steps = [
  ["Query Rewriter", "Rewrite query", GitBranch],
  ["Retriever", "Hybrid retrieval", Search],
  ["Research", "Research", BrainCircuit],
  ["Verification", "Verify claims", ShieldCheck],
  ["Correction", "Correction loop", Workflow],
  ["Citation", "Attach citations", FileText],
];

export function PendingRag({ mode }) {
  return <div className="pending-rag"><div className="pending-orb"><BrainCircuit size={22}/></div><div><b>{mode==="general"?"Generating response":"Processing document question"}</b><p>Waiting for the backend response and actual execution trace.</p><div className="thinking-dots" aria-hidden="true"><i/><i/><i/></div></div></div>;
}
export default function RagTrace({ message, pending, mode }) {
  const [error,setError] = useState("");
  const sourcesRef=useRef(null);
  const trace = message?.agent_trace || [];
  const citations = message?.citations || [];
  const isGeneral = message?.verification_status === "not_applicable";
  const isFailed = message?.verification_status === "failed";
  const score = percent(message?.confidence);
  return <aside className="evidence-panel">
    <div className="evidence-header"><span className="evidence-mark"><Network size={21}/></span><div><h2>Evidence & trace</h2><small>Backend verification record</small></div></div>
    {pending ? <div className="evidence-section"><PendingRag mode={mode}/></div> : !message ? <div className="evidence-empty"><ShieldCheck size={33}/><h3>No answer selected</h3><p>Ask a question or select an assistant response to inspect its sources and execution trace.</p></div> : <>
      <section className="evidence-section">
        <div className="section-line"><h3>Verification</h3><Status value={message.verification_status}/></div>
        {isGeneral ? <p className="caption">General chat is not checked against your documents.</p> : <><div className="score-block"><div className="score-ring" style={{"--score":score+"%"}}><span>{score}%</span></div><div><b>Verifier score</b><small>Not a probability of factual accuracy</small></div></div><div className="claim-counts"><div><b>{message.verified_claims ?? 0}</b><span>Supported claims</span></div><div><b>{message.unsupported_claims ?? 0}</b><span>Unsupported claims</span></div></div></>}
      </section>
      <section className="evidence-section"><div className="section-line"><h3>RAG pipeline</h3><button className="text-link" onClick={()=>sourcesRef.current?.scrollIntoView({block:"start"})}>Sources ({citations.length}) <ArrowDown size={13}/></button></div><p className="caption trace-count">{trace.length} recorded executions</p>
        {isGeneral ? <div className="trace-node"><Sparkles size={18}/> General chat <Status value="not_applicable"/></div> : <div className="pipeline-graph">{steps.map(([key,label,Icon],i)=>{
          const executions=trace.filter(t=>t.agent===key); const last=executions.at(-1);
          return <div key={key} className={"pipeline-step "+(key==="Correction"?"correction-step":"")}>
            {i>0 && <div className="pipeline-edge"><ArrowDown size={13}/></div>}
            <div className={"trace-node "+(last?"trace-"+tone(last.status):"trace-idle")}><span className="node-icon"><Icon size={17}/></span><span className="node-copy"><b>{label}</b><small>{last ? friendly(last.status)+" · "+executions.length+" run"+(executions.length>1?"s":"")+" · "+latency(executions.reduce((a,t)=>a+t.latency_ms,0)) : key==="Correction"?"Optional branch":"Not executed"}</small></span>{last ? last.status==="pass"?<Check size={16}/>:last.status==="fail"?<X size={16}/>:<span className="muted">–</span>:<span className="idle-dot"/>}</div>
          </div>;
        })}<div className="pipeline-loop"><GitBranch size={14}/> Correction → Verification (if needed)</div></div>}
        {isFailed && <Notice message="The backend reported a pipeline failure."/>}
        {trace.length>0 && <details className="trace-details"><summary>Execution timeline</summary>{trace.map((step,i)=><div key={i} className="timeline-row"><span className={"timeline-dot "+tone(step.status)}/><div><b>{step.agent} · {friendly(step.status)}</b><small>{step.detail || "No detail"}</small></div><span>{latency(step.latency_ms)}</span></div>)}</details>}
        {message.rewritten_query && <details className="trace-details"><summary>Rewritten query</summary><p>{message.rewritten_query}</p></details>}
      </section>
      <section className="evidence-section" ref={sourcesRef}><div className="section-line"><h3>Source citations</h3><span className="count-pill">{citations.length}</span></div><Notice message={error} onDismiss={()=>setError("")}/>
        {!citations.length ? <p className="caption">No source excerpts were returned for this answer.</p> : citations.map((c,i)=><article className="citation-card" key={c.source+"-"+i}><div className="citation-top"><span className="source-id">{c.source}</span><Status value={c.verification_status}/></div><b title={c.filename}>{c.filename}</b><small>{c.page == null?"Page unavailable":"Page "+c.page}</small><blockquote>{c.chunk_text}</blockquote><button className="text-link" onClick={async()=>{try{setError("");await saveDocument(api,c.document_id,c.filename)}catch(e){setError(e.message)}}}><FileText size={14}/> Download source PDF</button></article>)}
      </section>
    </>}
  </aside>;
}
