import { NavLink, Outlet } from "react-router-dom";
import { MessageSquare, FileStack, BarChart3, ShieldCheck, LogOut, LayoutDashboard } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import clsx from "clsx";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/chat", icon: MessageSquare, label: "Chat Workspace" },
  { to: "/documents", icon: FileStack, label: "Document Ledger" },
  { to: "/analytics", icon: BarChart3, label: "System Analytics" },
  { to: "/settings", icon: ShieldCheck, label: "User Settings" },
];

export default function AppShell() {
  const { user, signOut } = useAuth();

  return (
    <div className="h-screen w-full flex bg-[#071113]">
      {/* Sidebar - Expanded Navigation Panel */}
      <aside className="w-64 shrink-0 bg-[#0B1E22]/95 border-r border-brass/20 flex flex-col justify-between shadow-2xl z-20">
        
        {/* Top: Logo Branding */}
        <div>
          <div className="p-6 flex items-center gap-3 border-b border-brass/10">
            <div className="w-9 h-9 rounded-lg bg-brass text-ink font-display font-black flex items-center justify-center text-sm shadow-md shadow-brass/20">
              DC
            </div>
            <div>
              <span className="font-display text-lg text-paper tracking-wider font-semibold block">
                DocChat AI
              </span>
              <span className="font-mono text-[9px] text-brass/70 uppercase tracking-widest block mt-0.5">
                Verified RAG
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-1.5">
            <p className="px-3 font-mono text-[9px] uppercase tracking-wider text-paper/30 mb-2">
              Workspace
            </p>
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  clsx(
                    "w-full px-3 py-2.5 rounded-lg flex items-center gap-3 transition-all duration-200 border",
                    isActive
                      ? "bg-brass/10 border-brass/35 text-brass shadow-sm"
                      : "border-transparent text-paper/50 hover:text-paper hover:bg-paper/5"
                  )
                }
              >
                <Icon size={16} strokeWidth={2} className="shrink-0" />
                <span className="text-xs font-mono tracking-wide">{label}</span>
              </NavLink>
            ))}

            {user?.role === "admin" && (
              <>
                <div className="pt-4 pb-1">
                  <p className="px-3 font-mono text-[9px] uppercase tracking-wider text-paper/30">
                    Administration
                  </p>
                </div>
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    clsx(
                      "w-full px-3 py-2.5 rounded-lg flex items-center gap-3 transition-all duration-200 border",
                      isActive
                        ? "bg-brass/10 border-brass/35 text-brass shadow-sm"
                        : "border-transparent text-paper/50 hover:text-paper hover:bg-paper/5"
                    )
                  }
                >
                  <ShieldCheck size={16} strokeWidth={2} className="shrink-0" />
                  <span className="text-xs font-mono tracking-wide">Admin Overview</span>
                </NavLink>
              </>
            )}
          </nav>
        </div>

        {/* Bottom: User Card & Sign Out */}
        <div className="border-t border-brass/10 bg-[#071113]/30 p-4 space-y-4">
          {user && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-brass/10 border border-brass/25 flex items-center justify-center font-display font-bold text-brass text-xs shrink-0 shadow-inner">
                {user.full_name?.slice(0, 2).toUpperCase() || "US"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-mono font-semibold text-paper truncate leading-none">
                  {user.full_name}
                </p>
                <p className="text-[9px] font-mono text-brass/70 uppercase tracking-widest mt-1">
                  {user.role} Privilege
                </p>
              </div>
            </div>
          )}

          <button
            onClick={signOut}
            className="w-full py-2 px-3 rounded-lg flex items-center gap-3 text-paper/40 hover:text-seal-correction hover:bg-seal-correction/15 border border-transparent hover:border-seal-correction/25 transition-all duration-200"
          >
            <LogOut size={15} strokeWidth={2} className="shrink-0" />
            <span className="text-xs font-mono tracking-wide">Sign Out Session</span>
          </button>
        </div>

      </aside>

      {/* Content pane */}
      <main className="flex-1 min-w-0 bg-[#071113] relative overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}