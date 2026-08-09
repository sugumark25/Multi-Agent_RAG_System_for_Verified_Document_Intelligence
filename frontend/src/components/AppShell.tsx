import { NavLink, Outlet } from "react-router-dom";
import { MessageSquare, FileStack, BarChart3, Settings, LogOut, LayoutDashboard, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import clsx from "clsx";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/chat", icon: MessageSquare, label: "Chat Workspace" },
  { to: "/documents", icon: FileStack, label: "Document Ledger" },
  { to: "/analytics", icon: BarChart3, label: "System Analytics" },
  { to: "/settings", icon: Settings, label: "User Settings" },
];

export default function AppShell() {
  const { user, signOut } = useAuth();

  return (
    <div className="h-screen w-full flex bg-[#071113]">
      {/* Sidebar - Collapsed Navigation Panel (Icon-only) */}
      <aside className="w-20 shrink-0 bg-[#0B1E22]/95 border-r border-brass/20 flex flex-col justify-between shadow-2xl z-20 transition-all duration-300">
        
        {/* Top: Logo Branding */}
        <div>
          <div className="p-4 py-6 flex flex-col items-center justify-center border-b border-brass/10" title="DocChat AI - Verified RAG">
            <div className="w-9 h-9 rounded-lg bg-brass text-ink font-display font-black flex items-center justify-center text-sm shadow-md shadow-brass/20">
              DC
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 flex flex-col items-center space-y-3">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                title={label}
                className={({ isActive }) =>
                  clsx(
                    "p-3 rounded-xl flex items-center justify-center transition-all duration-200 border relative group",
                    isActive
                      ? "bg-brass/10 border-brass/35 text-brass shadow-sm"
                      : "border-transparent text-paper/50 hover:text-paper hover:bg-paper/5"
                  )
                }
              >
                <Icon size={20} strokeWidth={2} className="shrink-0" />
                <span className="sr-only">{label}</span>
              </NavLink>
            ))}

            {user?.role === "admin" && (
              <NavLink
                to="/admin"
                title="Admin Overview"
                className={({ isActive }) =>
                  clsx(
                    "p-3 rounded-xl flex items-center justify-center transition-all duration-200 border relative group",
                    isActive
                      ? "bg-brass/10 border-brass/35 text-brass shadow-sm"
                      : "border-transparent text-paper/50 hover:text-paper hover:bg-paper/5"
                  )
                }
              >
                <ShieldCheck size={20} strokeWidth={2} className="shrink-0" />
                <span className="sr-only">Admin Overview</span>
              </NavLink>
            )}
          </nav>
        </div>

        {/* Bottom: User Avatar & Sign Out */}
        <div className="border-t border-brass/10 bg-[#071113]/30 p-3 flex flex-col items-center gap-4">
          {user && (
            <div
              className="w-10 h-10 rounded-xl bg-brass/10 border border-brass/25 flex items-center justify-center font-display font-bold text-brass text-sm shrink-0 shadow-inner"
              title={`${user.full_name} (${user.role} Privilege)`}
            >
              {user.full_name?.slice(0, 2).toUpperCase() || "US"}
            </div>
          )}

          <button
            onClick={signOut}
            title="Sign Out Session"
            className="p-3 rounded-xl flex items-center justify-center text-paper/40 hover:text-seal-correction hover:bg-seal-correction/15 border border-transparent hover:border-seal-correction/25 transition-all duration-200"
          >
            <LogOut size={20} strokeWidth={2} className="shrink-0" />
            <span className="sr-only">Sign Out Session</span>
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