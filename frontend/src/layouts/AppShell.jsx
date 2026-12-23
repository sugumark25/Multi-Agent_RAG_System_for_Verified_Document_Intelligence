import { BarChart3, BookOpen, ChevronDown, ClipboardList, FileText, House, LogOut, Menu, MessageCircle, PanelLeftClose, Server, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import Brand from "../components/Brand";
import { initials } from "../utils/format";

const nav = [
  { to: "/", label: "Overview", icon: House },
  { to: "/chat", label: "AI Chat", icon: MessageCircle },
  { to: "/documents", label: "Documents", icon: FileText },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/tasks", label: "Tasks", icon: ClipboardList },
];
export default function AppShell() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(null);
  const location = useLocation();
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    let active = true;
    const check = async () => {
      try { await api.health.public(); if (active) setOnline(true); }
      catch { if (active) setOnline(false); }
    };
    check(); const t = setInterval(check, 30000);
    return () => { active = false; clearInterval(t); };
  }, []);
  const page = location.pathname.startsWith("/chat") ? "AI Chat" : nav.find(n => n.to === location.pathname)?.label || "Host controls";
  return <div className="app-shell">
    {open && <button className="sidebar-mask" aria-label="Close menu" onClick={() => setOpen(false)}/>}
    <aside className={"sidebar " + (open ? "sidebar-open" : "")}>
      <div className="sidebar-brand"><Brand light/><button className="sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><PanelLeftClose size={19}/></button></div>
      <div className="workspace-caption">WORKSPACE</div>
      <nav className="nav-links" aria-label="Main navigation">{nav.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === "/"} className={({isActive}) => "nav-item" + (isActive ? " active" : "")}><Icon size={19}/><span>{label}</span></NavLink>)}</nav>
      {user.role === "host" && <><div className="workspace-caption host-caption">HOST OPERATIONS</div><nav className="nav-links" aria-label="Host navigation"><NavLink to="/host" className={({isActive}) => "nav-item" + (isActive ? " active" : "")}><Server size={19}/><span>System overview</span></NavLink></nav></>}
      <div className="sidebar-bottom">
        <div className="system-chip"><span className={"health-dot " + (online === true ? "online" : online === false ? "offline" : "")}/><div><b>{online === true ? "API connected" : online === false ? "API unreachable" : "Checking API"}</b><small>Backend connection</small></div></div>
        <div className="sidebar-profile"><span className="avatar">{initials(user.full_name)}</span><span className="profile-info"><b>{user.full_name}</b><small>{user.role === "host" ? "System Host" : "Personal workspace"}</small></span><button className="side-icon" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={19}/></button></div>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={23}/></button><span className="topbar-section">Workspace</span><ChevronDown className="breadcrumb-chevron" size={14}/><b>{page}</b></div><div className="topbar-right"><span className="topbar-private"><BookOpen size={16}/> Your knowledge base</span><span className="avatar small">{initials(user.full_name)}</span></div></header>
      <main className={"main-content " + (location.pathname.startsWith("/chat") ? "chat-content" : "")}><Outlet/></main>
    </div>
  </div>;
}
