import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowUp, BrainCircuit, ChevronDown, Copy, FileText, History, MessageCircle, Plus, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { buildQuery, dateLabel, isReady, percent } from "../utils/format";
import { useResource } from "../utils/useResource";
import { Confirm, Empty, Loading, Notice, Status } from "../components/UI";
import RagTrace, { PendingRag } from "../components/RagTrace";

function AssistantMessage({ message, selected, onSelect }) {
  const [copied,setCopied] = useState(false);
  const [copyError,setCopyError]=useState("");
  return <article className={"message assistant-message "+(selected?"selected-message":"")}>
    <span className="assistant-avatar"><BrainCircuit size={21}/></span>
    <div className="message-body"><div className="message-meta"><b>DocChat AI</b><span>{dateLabel(message.created_at,true)}</span></div>
      <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]} components={{a:({node,...props})=><a {...props} target="_blank" rel="noopener noreferrer"/>}}>{message.content}</ReactMarkdown></div>
      <div className="message-actions"><Status value={message.verification_status}/>{message.verification_status!=="not_applicable"&&<span className="caption">{percent(message.confidence)}% score</span>}<button className="text-link" onClick={onSelect}><ShieldCheck size={15}/> {selected?"Evidence selected":"View evidence"}</button><button className="icon-button" title="Copy answer" aria-label="Copy answer" onClick={async()=>{try{await navigator.clipboard.writeText(message.content);setCopied(true);setCopyError("");setTimeout(()=>setCopied(false),1800)}catch{setCopyError("Clipboard access unavailable.")}}}><Copy size={15}/></button>{copied&&<span className="caption">Copied</span>}</div><Notice message={copyError}/>
    </div>
  </article>;
}

export default function Chat() {
  const { chatId }=useParams(); const navigate=useNavigate(); const {user}=useAuth();
  const history=useResource(signal=>api.chat.list(signal));
  const docs=useResource(signal=>api.documents.list(signal));
  const [messages,setMessages]=useState([]);
  const [loading,setLoading]=useState(!!chatId);
  const [loadError,setLoadError]=useState("");
  const [reload,setReload]=useState(0);
  const [question,setQuestion]=useState("");
  const [mode,setMode]=useState("document");
  const [selectedIds,setSelectedIds]=useState(null);
  const [selectedMessage,setSelectedMessage]=useState(null);
  const [pending,setPending]=useState(null);
  const [error,setError]=useState("");
  const [deleteItem,setDeleteItem]=useState(null);
  const [historyOpen,setHistoryOpen]=useState(false);
  const [evidenceOpen,setEvidenceOpen]=useState(false);
  const scrollRef=useRef(null), routeRef=useRef(chatId), mounted=useRef(true), busy=useRef(false);
  routeRef.current=chatId;
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
  const ready=(docs.data||[]).filter(isReady);
  const docIds=(selectedIds??ready.slice(0,100).map(d=>d.id)).filter(id=>ready.some(d=>d.id===id));
  const processing=(docs.data||[]).some(d=>d.status==="processing");
  useEffect(()=>{if(!processing)return;const timer=setInterval(()=>docs.refresh({quiet:true}),4000);return()=>clearInterval(timer)},[processing,docs.refresh]);
  useEffect(()=>{
    const controller=new AbortController();
    setMessages([]);setSelectedMessage(null);setQuestion("");setLoadError("");setHistoryOpen(false);
    if(!chatId){setLoading(false);return()=>controller.abort()}
    setLoading(true);
    api.chat.messages(chatId,controller.signal).then(rows=>{if(!controller.signal.aborted){setMessages(rows);setSelectedMessage(rows.filter(x=>x.role==="assistant").at(-1)?.id??null);setLoading(false)}}).catch(e=>{if(e.name!=="AbortError"&&!controller.signal.aborted){setLoadError(e.message);setLoading(false)}});
    return()=>controller.abort();
  },[chatId,reload]);
  useEffect(()=>{if(scrollRef.current)scrollRef.current.scrollTop=scrollRef.current.scrollHeight},[messages,pending,loading]);
  const activeAnswer=messages.find(m=>m.id===selectedMessage&&m.role==="assistant")||messages.filter(m=>m.role==="assistant").at(-1);
  async function send(e){
    e?.preventDefault();
    if(busy.current||loading)return;
    setError("");
    let body;
    try{body=buildQuery({question,mode,selectedIds:docIds,chatId})}catch(e){setError(e.message);return}
    const origin=chatId;
    busy.current=true;setPending({question:body.question,mode});setQuestion("");
    try{
      const result=await api.chat.query(body);
      if(!mounted.current||routeRef.current!==origin)return;
      const now=new Date().toISOString();
      setMessages(prev=>[...prev,{id:"local-"+result.message_id,role:"user",content:body.question,created_at:now},{...result,id:result.message_id,role:"assistant",content:result.answer,created_at:now}]);
      setSelectedMessage(result.message_id);
      history.refresh({quiet:true});
      if(!origin)navigate("/chat/"+encodeURIComponent(result.chat_id),{replace:true});
    }catch(e){if(mounted.current&&routeRef.current===origin){setError(e.message);setQuestion(body.question)}}
    finally{busy.current=false;if(mounted.current)setPending(null)}
  }
  const disabled=!!pending||loading;
  return <div className="chat-workspace">
    <aside className={"chat-history "+(historyOpen?"chat-history-open":"")}><div className="chat-history-head"><div><h2>Conversations</h2><small>Saved chat history</small></div><button className="icon-button chat-mobile-close" aria-label="Close history" onClick={()=>setHistoryOpen(false)}><X size={20}/></button></div>
      <button className="button primary full" disabled={disabled} onClick={()=>{setQuestion("");setError("");navigate("/chat");setHistoryOpen(false)}}><Plus size={18}/> New conversation</button>
      {history.loading&&!history.data?<Loading inline label="Loading chats…"/>:<><Notice message={history.error}/><div className="chat-history-list">{(history.data||[]).map(c=><div key={c.id} className={"chat-history-item "+(c.id===chatId?"current":"")}><button className="chat-history-link" disabled={disabled} onClick={()=>navigate("/chat/"+encodeURIComponent(c.id))}><MessageCircle size={16}/><span title={c.title}>{c.title}</span></button><button className="icon-button" aria-label={"Delete "+c.title} disabled={disabled} onClick={()=>setDeleteItem(c)}><Trash2 size={15}/></button></div>)}</div>{!history.data?.length&&<p className="caption">Your conversations will appear here.</p>}</>}
    </aside>
    <section className="chat-main">
      <div className="chat-heading"><button className="icon-button mobile-chat-tool" aria-label="Show conversations" onClick={()=>setHistoryOpen(true)}><History size={20}/></button><div><h1>{(history.data||[]).find(c=>c.id===chatId)?.title||"AI Chat"}</h1><p>{mode==="document"?"Document-grounded conversation":"General AI conversation"}</p></div><span className="chat-mode-badge"><span/>{mode==="document"?"RAG mode":"General mode"}</span><button className="icon-button mobile-chat-tool" aria-label="Show evidence" onClick={()=>setEvidenceOpen(true)}><ShieldCheck size={21}/></button></div>
      <div className="chat-scroll" ref={scrollRef}>
        {loading?<Loading label="Loading conversation…"/>:loadError?<div className="chat-error"><Notice message={loadError}/><button className="button secondary" onClick={()=>setReload(x=>x+1)}>Retry</button></div>:!messages.length&&!pending?<div className="chat-welcome"><div className="welcome-orb"><span/><BrainCircuit size={42}/></div><h2>What would you like to explore?</h2><p>Ask your documents a question, get a grounded answer and inspect the verification trace.</p><div className="suggestion-grid">{["Summarize the selected documents.","What are the main findings?","Compare the key concepts.","Explain the most important claims."].map(t=><button key={t} onClick={()=>setQuestion(t)}><Sparkles size={16}/>{t}</button>)}</div></div>:<div className="messages">{messages.map(m=>m.role==="assistant"?<AssistantMessage key={m.id} message={m} selected={activeAnswer?.id===m.id} onSelect={()=>{setSelectedMessage(m.id);setEvidenceOpen(true)}}/>:<article className="message user-message" key={m.id}><div className="message-body"><div className="message-meta"><b>{user.full_name}</b><span>{dateLabel(m.created_at,true)}</span></div><p>{m.content}</p></div></article>)}
          {pending&&<><article className="message user-message"><div className="message-body"><div className="message-meta"><b>{user.full_name}</b><span>Now</span></div><p>{pending.question}</p></div></article><PendingRag mode={pending.mode}/></>}
        </div>}
      </div>
      <div className="chat-composer"><Notice message={error} onDismiss={()=>setError("")}/><Notice message={docs.error&&mode==="document"?docs.error:""}/><form onSubmit={send}>
        <div className="composer-options"><div className="mode-switch"><button type="button" disabled={disabled} className={mode==="document"?"active":""} onClick={()=>setMode("document")}><FileText size={15}/> Documents</button><button type="button" disabled={disabled} className={mode==="general"?"active":""} onClick={()=>setMode("general")}><Sparkles size={15}/> General</button></div>
          {mode==="document"&&<details className="source-picker"><summary><FileText size={15}/>{docIds.length} selected <ChevronDown size={13}/></summary><div className="source-menu"><div className="source-menu-heading"><b>Choose source PDFs</b><button type="button" className="text-link" disabled={disabled} onClick={()=>setSelectedIds(ready.slice(0,100).map(d=>d.id))}>Select up to 100</button></div>{ready.length?<div className="source-menu-list">{ready.map(d=><label key={d.id}><input type="checkbox" checked={docIds.includes(d.id)} disabled={disabled||(!docIds.includes(d.id)&&docIds.length>=100)} onChange={()=>setSelectedIds(docIds.includes(d.id)?docIds.filter(id=>id!==d.id):[...docIds,d.id])}/><span>{d.filename}</span></label>)}</div>:<p className="caption">No ready documents. <Link to="/documents">Upload PDFs</Link></p>}<button type="button" disabled={disabled} className="text-link" onClick={()=>setSelectedIds([])}>Clear selection</button></div></details>}
        </div>
        <div className="composer-field"><textarea rows={2} maxLength={8000} placeholder={mode==="document"?"Ask a question about your documents…":"Ask anything…"} aria-label="Your question" value={question} disabled={disabled||!!loadError} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(question.trim()&&(mode==="general"||docIds.length))send()}}}/><button type="submit" className="send-button" aria-label="Send question" disabled={disabled||!!loadError||!question.trim()||(mode==="document"&&!docIds.length)}><ArrowUp size={22}/></button></div>
      </form><div className="composer-footer"><span>{mode==="document"?(docIds.length?"Sources limited to selected PDFs.":"Select a ready PDF or switch to General mode."):"General answers are not document verified."}</span><span>Enter to send · Shift+Enter for newline</span></div></div>
    </section>
    <div className={"evidence-wrap "+(evidenceOpen?"evidence-open":"")}><button className="icon-button evidence-close" aria-label="Close evidence" onClick={()=>setEvidenceOpen(false)}><X size={20}/></button><RagTrace message={activeAnswer} pending={!!pending} mode={pending?.mode||mode}/></div>
    {deleteItem&&<Confirm title="Delete conversation?" description="Remove this conversation and its saved messages." action={async()=>{await api.chat.remove(deleteItem.id);if(deleteItem.id===chatId)navigate("/chat");await history.refresh({quiet:true})}} onClose={()=>setDeleteItem(null)}/>}
  </div>;
}
