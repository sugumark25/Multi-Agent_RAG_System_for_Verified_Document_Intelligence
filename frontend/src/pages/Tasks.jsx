import { ClipboardList, Plus, RefreshCw, Trash2, Mail } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Confirm, Empty, ErrorPanel, Loading, Modal, Notice, PageHeader, Status } from "../components/UI";
import { dateLabel } from "../utils/format";
import { useResource } from "../utils/useResource";

function TaskForm({onClose,onCreated}){
  const [body,setBody]=useState({title:"",description:"",assigned_to_email:"",priority:"medium",due_date:""});
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const change=e=>setBody(v=>({...v,[e.target.name]:e.target.value}));
  async function submit(e){e.preventDefault();setBusy(true);setError("");try{
    await api.tasks.create({...body,title:body.title.trim(),assigned_to_email:body.assigned_to_email.trim(),due_date:body.due_date?new Date(body.due_date).toISOString():null});
    onCreated();onClose();
  }catch(e){setError(e.message)}finally{setBusy(false)}}
  return <Modal title="Assign a task" description="Assign a task to a registered user by Google email." locked={busy} onClose={onClose}><form className="task-form" onSubmit={submit}><Notice message={error}/><label>Task title<input name="title" required maxLength={160} value={body.title} onChange={change}/></label><label>Assignee email<input name="assigned_to_email" type="email" required value={body.assigned_to_email} onChange={change} placeholder="user@example.com"/></label><label>Description<textarea name="description" rows={4} maxLength={4000} value={body.description} onChange={change}/></label><div className="form-grid"><label>Priority<select name="priority" value={body.priority} onChange={change}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><label>Due date (optional)<input name="due_date" type="date" value={body.due_date} onChange={change}/></label></div><div className="modal-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" type="submit" disabled={busy}>{busy?"Assigning…":"Assign task"}</button></div></form></Modal>
}

export default function Tasks(){
  const {user}=useAuth(),host=user.role==="host";const r=useResource(signal=>api.tasks.list(signal));
  const [create,setCreate]=useState(false),[remove,setRemove]=useState(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState({});
  const tasks=r.data||[];
  async function action(id,fn,label){setBusy(s=>({...s,[id]:true}));setError("");setNotice("");try{await fn();setNotice(label);await r.refresh({quiet:true})}catch(e){setError(e.message)}finally{setBusy(s=>({...s,[id]:false}))}}
  return <div className="page"><PageHeader title={host?"Task management":"My tasks"} description={host?"Assign work and monitor task completion.":"Manage tasks assigned to you by the system host."} actions={<><button className="button secondary" disabled={r.loading} onClick={()=>r.refresh()}><RefreshCw size={16}/> Refresh</button>{host&&<button className="button primary" onClick={()=>setCreate(true)}><Plus size={18}/> Assign task</button>}</>}/>
    <Notice message={error} onDismiss={()=>setError("")}/><Notice message={notice} success onDismiss={()=>setNotice("")}/>
    <div className="doc-summary">{["pending","in_progress","completed"].map(s=><div key={s}><b>{tasks.filter(t=>t.status===s).length}</b><span>{s==="in_progress"?"In progress":s[0].toUpperCase()+s.slice(1)}</span></div>)}</div>
    {r.loading&&!r.data?<Loading/>:r.error&&!r.data?<ErrorPanel message={r.error} retry={r.refresh}/>:!tasks.length?<section className="panel"><Empty icon={ClipboardList} title="No tasks yet" description={host?"Assign a task to a registered user.":"Assigned tasks will appear here."} action={host&&<button className="button primary" onClick={()=>setCreate(true)}>Assign task</button>}/></section>:<div className="task-grid">{tasks.map(t=><article className="panel task-card" key={t.id}><div className="section-line"><Status value={t.status}/><span className={"priority "+t.priority}>{t.priority} priority</span></div><h2>{t.title}</h2><p className="task-description">{t.description||"No description"}</p><div className="task-meta"><span>{host?"Assigned to":"Assigned by"}</span><b>{(host?t.assigned_to_name:t.assigned_by_name)||"—"}</b><span>Due date</span><b>{dateLabel(t.due_date)}</b><span>Notification</span><Status value={t.email_status}/></div><div className="task-actions"><select aria-label={"Status for "+t.title} disabled={!!busy[t.id]} value={t.status} onChange={e=>action(t.id,()=>api.tasks.update(t.id,e.target.value),"Task status updated.")}><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select>{host&&t.email_status==="failed"&&<button className="icon-button" disabled={!!busy[t.id]} aria-label="Retry notification" title="Retry notification" onClick={()=>action(t.id,()=>api.tasks.retryEmail(t.id),"Notification retry completed.")}><Mail size={18}/></button>}{host&&<button className="icon-button danger-icon" disabled={!!busy[t.id]} aria-label={"Delete "+t.title} onClick={()=>setRemove(t)}><Trash2 size={18}/></button>}</div></article>)}</div>}
    {r.data&&<Notice message={r.error}/>}
    {create&&<TaskForm onClose={()=>setCreate(false)} onCreated={()=>{setNotice("Task assigned.");r.refresh({quiet:true})}}/>}
    {remove&&<Confirm title="Delete task?" description={remove.title} action={async()=>{await api.tasks.remove(remove.id);await r.refresh({quiet:true});setNotice("Task deleted.")}} onClose={()=>setRemove(null)}/>}
  </div>;
}
