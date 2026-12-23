import { useEffect, useRef, useState } from "react";
import { Download, FileText, FolderOpen, RefreshCw, Search, ShieldCheck, Trash2, UploadCloud, X } from "lucide-react";
import { api } from "../api/client";
import { Confirm, Empty, ErrorPanel, Loading, Notice, PageHeader, Status } from "../components/UI";
import { dateLabel, isReady, saveDocument } from "../utils/format";
import { useResource } from "../utils/useResource";
import { Link } from "react-router-dom";

export default function Documents() {
  const r = useResource(signal => api.documents.list(signal));
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [drag,setDrag] = useState(false);
  const [uploading,setUploading] = useState(false);
  const [operation,setOperation] = useState({});
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const [deleteDoc,setDeleteDoc] = useState(null);
  const input = useRef(null);
  const documents = r.data || [];
  const processing = documents.some(d => d.status === "processing");
  useEffect(() => { if (!processing) return; const t = setInterval(()=>r.refresh({quiet:true}),3000); return ()=>clearInterval(t); },[processing,r.refresh]);
  async function upload(files) {
    if (uploading || !files.length) return;
    setUploading(true);setError("");setNotice("");
    const errors=[];let accepted=0;
    for (const f of files) {
      if (!f.name.toLowerCase().endsWith(".pdf")) { errors.push(f.name+": PDFs only"); continue; }
      try { await api.documents.upload(f);accepted++; }
      catch(e) { errors.push(f.name+": "+e.message); }
    }
    if (errors.length) setError(errors.join(" · "));
    if (accepted) setNotice(accepted+" upload"+(accepted===1?"":"s")+" accepted. Processing status is updated by the server.");
    setUploading(false); await r.refresh({quiet:true});
    if (input.current) input.current.value="";
  }
  async function action(doc,key,fn) {
    setOperation(old=>({...old,[doc.id]:key}));setError("");setNotice("");
    try {
      const result=await fn();
      if(key==="verify") setNotice(result.verification_status==="integrity_verified"?"File integrity verified. The saved file matches its original hash.":"Integrity check completed: "+result.verification_status);
      else if(key==="retry") setNotice("Processing retry requested.");
      await r.refresh({quiet:true});
    }catch(e){setError(e.message);}finally{setOperation(old=>({...old,[doc.id]:null}));}
  }
  const visible=documents.filter(d=>d.filename.toLowerCase().includes(query.toLowerCase()) && (filter==="all" || d.status===filter));
  return <div className="page">
    <PageHeader title="Documents" description="Upload PDFs, monitor ingestion and manage your personal knowledge base." actions={<><button className="button secondary" disabled={r.loading} onClick={()=>r.refresh()}><RefreshCw size={16}/> Refresh</button><Link to="/chat" className="button primary">Ask documents</Link></>}/>
    <Notice message={notice} success onDismiss={()=>setNotice("")}/><Notice message={error} onDismiss={()=>setError("")}/>
    <section className={"dropzone "+(drag?"dragging":"")} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);upload(Array.from(e.dataTransfer.files));}}>
      <div className="drop-icon"><UploadCloud size={30}/></div><div><h2>{uploading?"Uploading documents…":"Drop PDFs here"}</h2><p>Your PDFs are extracted, chunked and indexed in Qdrant by the backend.</p></div><button className="button primary" disabled={uploading} onClick={()=>input.current.click()}><UploadCloud size={17}/> Browse files</button><input type="file" accept=".pdf,application/pdf" multiple ref={input} onChange={e=>upload(Array.from(e.target.files))} hidden/>
    </section>
    <div className="doc-summary"><div><b>{documents.length}</b><span>Total documents</span></div><div><b>{documents.filter(isReady).length}</b><span>Ready for chat</span></div><div><b>{documents.filter(d=>d.status==="processing").length}</b><span>Processing</span></div><div><b>{documents.filter(d=>d.status==="failed").length}</b><span>Failed</span></div></div>
    <section className="panel document-panel">
      <div className="document-toolbar"><div><h2>Your library</h2><p>{visible.length} of {documents.length} documents</p></div><div className="filters"><label className="search-input"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search PDFs…" aria-label="Search PDFs"/>{query&&<button className="icon-button" onClick={()=>setQuery("")} aria-label="Clear search"><X size={15}/></button>}</label><select aria-label="Filter by status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option>{["ready","processing","failed","deleting"].map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></div></div>
      {r.loading && !r.data ? <Loading label="Loading documents…"/> : r.error && !r.data ? <ErrorPanel message={r.error} retry={r.refresh}/> : visible.length ? <><Notice message={r.error}/><div className="table-scroll"><table><thead><tr><th>Document</th><th>Processing</th><th>Integrity</th><th>Pages / chunks</th><th>Added</th><th>Actions</th></tr></thead><tbody>{visible.map(doc=> <tr key={doc.id}>
        <td><span className="document-name"><span className="row-icon pdf"><FileText size={21}/></span><span className="truncate"><b title={doc.filename}>{doc.filename}</b><small>PDF document</small></span></span></td>
        <td><Status value={doc.status}/></td><td><Status value={doc.verification_status}/></td><td>{doc.num_pages} / {doc.num_chunks}</td><td>{dateLabel(doc.created_at)}</td>
        <td><div className="document-actions">
          <button onClick={()=>action(doc,"download",()=>saveDocument(api,doc.id,doc.filename))} disabled={!!operation[doc.id] || doc.status==="deleting"} className="icon-button" title="Download PDF" aria-label={"Download "+doc.filename}><Download size={18}/></button>
          <button className="icon-button" title="Check file integrity" aria-label={"Verify integrity "+doc.filename} disabled={doc.status!=="ready" || !!operation[doc.id]} onClick={()=>action(doc,"verify",()=>api.documents.verify(doc.id))}><ShieldCheck size={18}/></button>
          {doc.status==="failed" && <button className="icon-button" title="Retry processing" aria-label="Retry processing" disabled={!!operation[doc.id]} onClick={()=>action(doc,"retry",()=>api.documents.retry(doc.id))}><RefreshCw size={18}/></button>}
          <button className="icon-button danger-icon" title="Delete document" aria-label={"Delete "+doc.filename} disabled={!!operation[doc.id] || doc.status==="processing"} onClick={()=>setDeleteDoc(doc)}><Trash2 size={18}/></button>
        </div></td></tr>)}</tbody></table></div><p className="caption table-note">File integrity checks whether the stored PDF matches its original SHA-256 hash, not whether the document’s factual claims are true.</p></> : <><Notice message={r.error}/><Empty icon={FolderOpen} title={documents.length?"No matching documents":"Upload your first PDF"} description={documents.length?"Try a different search or status filter.":"Choose a readable PDF to begin building your knowledge base."} action={!documents.length && <button className="button primary" onClick={()=>input.current.click()}>Browse files</button>}/></>}
    </section>
    {deleteDoc && <Confirm title="Delete document?" description={'Remove "'+deleteDoc.filename+'" and its indexed content. This cannot be undone.'} action={async()=>{await api.documents.remove(deleteDoc.id);await r.refresh({quiet:true});setNotice("Document deleted.");}} onClose={()=>setDeleteDoc(null)}/>}
  </div>;
}
