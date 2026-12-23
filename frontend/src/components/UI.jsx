import { AlertCircle, CheckCircle2, FileSearch, LoaderCircle, RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { friendly, tone } from "../utils/format";

export function Status({ value, label }) {
  return <span className={"status " + tone(value)}><i/>{label || friendly(value)}</span>;
}
export function Notice({ message, success = false, onDismiss }) {
  if (!message) return null;
  const Icon = success ? CheckCircle2 : AlertCircle;
  return <div className={"notice " + (success ? "success" : "error")} role={success ? "status" : "alert"}><Icon size={18}/><span>{message}</span>{onDismiss && <button aria-label="Dismiss" className="icon-button" onClick={onDismiss}><X size={16}/></button>}</div>;
}
export function Loading({ label = "Loading…", inline = false }) {
  return <div className={inline ? "inline-loading" : "loading-panel"} role="status"><LoaderCircle className="spin" size={22}/><span>{label}</span></div>;
}
export function Empty({ icon: Icon = FileSearch, title, description, action }) {
  return <div className="empty"><div className="empty-icon"><Icon size={27}/></div><h3>{title}</h3>{description && <p>{description}</p>}{action}</div>;
}
export function ErrorPanel({ message, retry }) {
  return <div className="panel error-panel"><Notice message={message}/>{retry && <button className="button secondary" onClick={retry}><RefreshCw size={16}/> Retry</button>}</div>;
}
export function PageHeader({ overline, title, description, actions }) {
  return <div className="page-header"><div>{overline && <div className="eyebrow">{overline}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="page-actions">{actions}</div>}</div>;
}
export function CardHeader({ title, description, actions }) {
  return <div className="card-header"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{actions}</div>;
}
export function Modal({ title, description, children, onClose, locked = false }) {
  const dialog = useRef(null);
  const closeRef = useRef(onClose);
  const lockedRef = useRef(locked);
  useEffect(() => { closeRef.current = onClose; lockedRef.current = locked; },[onClose,locked]);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    const cancel = (e) => { e.preventDefault(); if (!lockedRef.current) closeRef.current(); };
    node.addEventListener("cancel", cancel);
    return () => { node.removeEventListener("cancel", cancel); node.close(); };
  }, []);
  return <dialog className="modal" ref={dialog} aria-labelledby="modal-title" onClick={(e) => { if (e.target === dialog.current && !locked) onClose(); }}>
    <div className="modal-inner"><div className="card-header"><h2 id="modal-title">{title}</h2><button className="icon-button" disabled={locked} onClick={onClose} aria-label="Close dialog"><X size={20}/></button></div>{description && <p className="muted">{description}</p>}{children}</div>
  </dialog>;
}
export function Confirm({ title, description, action, onClose, actionLabel = "Delete" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <Modal title={title} description={description} locked={busy} onClose={onClose}>
    <Notice message={error}/>
    <div className="modal-actions"><button className="button secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="button danger" disabled={busy} onClick={async () => { setBusy(true); try { await action(); onClose(); } catch (e) { setError(e.message); } finally { setBusy(false); } }}>{busy ? "Please wait…" : actionLabel}</button></div>
  </Modal>;
}
