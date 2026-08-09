import { useEffect, useState } from "react";
import * as api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { 
  ShieldAlert, 
  Users, 
  FileCheck2, 
  Trash2, 
  Plus, 
  X, 
  Loader2, 
  FileText, 
  Check, 
  XSquare, 
  ClipboardList, 
  Clock, 
  UserPlus, 
  UserCheck 
} from "lucide-react";
import clsx from "clsx";

export default function AdminPage() {
  const { user: currentAdmin } = useAuth();
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  
  const [activeTab, setActiveTab] = useState<"users" | "documents" | "tasks" | "assign">("users");
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "user",
  });

  const [assignFormData, setAssignFormData] = useState({
    title: "",
    description: "",
    assignedToId: "",
    dueDate: "",
    priority: "medium",
  });

  const refreshData = () => {
    api.getAdminOverview().then(setOverview).catch(() => {});
    api.getAdminUsers().then(setUsers).catch(() => {});
    api.adminListDocuments().then(setDocuments).catch(() => {});
    api.listTasks().then(setTasks).catch(() => {});
  };

  useEffect(() => {
    refreshData();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAssignInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setAssignFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.adminAddUser({
        email: formData.email,
        password: formData.password,
        full_name: formData.fullName,
        role: formData.role,
      });
      setShowAddModal(false);
      setFormData({ fullName: "", email: "", password: "", role: "user" });
      refreshData();
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not register new staff.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.createTask({
        title: assignFormData.title,
        description: assignFormData.description,
        assigned_to_id: assignFormData.assignedToId,
        due_date: assignFormData.dueDate ? new Date(assignFormData.dueDate).toISOString() : undefined,
        priority: assignFormData.priority,
      });
      setAssignFormData({ title: "", description: "", assignedToId: "", dueDate: "", priority: "medium" });
      setActiveTab("tasks");
      refreshData();
      alert("Task created and assigned successfully!");
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not assign task.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (userId: string) => {
    if (confirm("Are you sure you want to remove this staff member?")) {
      try {
        await api.adminDeleteUser(userId);
        refreshData();
      } catch (err: any) {
        alert(err?.response?.data?.detail || "Could not delete user.");
      }
    }
  };

  const handleVerifyDocument = async (docId: string, status: "verified" | "rejected" | "unverified") => {
    try {
      await api.adminVerifyDocument(docId, status);
      refreshData();
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Could not verify document.");
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (confirm("Are you sure you want to delete this task?")) {
      try {
        await api.deleteTask(taskId);
        refreshData();
      } catch (err: any) {
        alert(err?.response?.data?.detail || "Could not delete task.");
      }
    }
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-8 max-w-5xl mx-auto space-y-8 relative">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass/70">
            Administrator Ledger
          </p>
          <h1 className="font-display text-2xl text-paper mt-0.5">
            Admin Overview
          </h1>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setActiveTab("assign")}
            className="flex items-center gap-1.5 px-4 py-2 border border-brass/25 hover:bg-brass/5 text-brass font-semibold rounded-md transition-all text-xs font-mono"
          >
            <ClipboardList size={14} />
            Assign Task
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-brass text-ink font-semibold rounded-md hover:bg-brass/90 transition-all text-xs font-mono shadow-md shadow-brass/5"
          >
            <Plus size={14} />
            Add Staff
          </button>
        </div>
      </div>

      {/* Grid: 3 Metric Cards */}
      {overview && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="glass-card flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-paper/40 mb-2">
                Registered Staff
              </p>
              <p className="font-display text-3xl font-semibold text-paper">{overview.active_users}</p>
            </div>
            <div className="p-2.5 rounded bg-brass/10 border border-brass/25">
              <Users size={16} className="text-brass" />
            </div>
          </div>
          <div className="glass-card flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-paper/40 mb-2">
                Ingested Documents
              </p>
              <p className="font-display text-3xl font-semibold text-paper">{overview.total_documents}</p>
            </div>
            <div className="p-2.5 rounded bg-brass/10 border border-brass/25">
              <FileCheck2 size={16} className="text-brass" />
            </div>
          </div>
          <div className="glass-card flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-paper/40 mb-2">
                Failure Event Rate
              </p>
              <p
                className={`font-display text-3xl font-semibold ${
                  overview.error_rate > 0.05 ? "text-seal-correction" : "text-seal-verified"
                }`}
              >
                {Math.round(overview.error_rate * 100)}%
              </p>
            </div>
            <div className="p-2.5 rounded bg-brass/10 border border-brass/25">
              <ShieldAlert size={16} className="text-brass" />
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-4 border-b border-brass/10 pb-px">
        <button
          onClick={() => setActiveTab("users")}
          className={clsx(
            "pb-3 text-xs font-mono uppercase tracking-wider border-b-2 px-2 transition-all",
            activeTab === "users"
              ? "border-brass text-brass font-bold"
              : "border-transparent text-paper/40 hover:text-paper/70"
          )}
        >
          Staff Directory
        </button>
        <button
          onClick={() => setActiveTab("documents")}
          className={clsx(
            "pb-3 text-xs font-mono uppercase tracking-wider border-b-2 px-2 transition-all",
            activeTab === "documents"
              ? "border-brass text-brass font-bold"
              : "border-transparent text-paper/40 hover:text-paper/70"
          )}
        >
          Document Verification ({documents.length})
        </button>
        <button
          onClick={() => setActiveTab("tasks")}
          className={clsx(
            "pb-3 text-xs font-mono uppercase tracking-wider border-b-2 px-2 transition-all",
            activeTab === "tasks"
              ? "border-brass text-brass font-bold"
              : "border-transparent text-paper/40 hover:text-paper/70"
          )}
        >
          Tasks Board ({tasks.length})
        </button>
        <button
          onClick={() => setActiveTab("assign")}
          className={clsx(
            "pb-3 text-xs font-mono uppercase tracking-wider border-b-2 px-2 transition-all",
            activeTab === "assign"
              ? "border-brass text-brass font-bold"
              : "border-transparent text-paper/40 hover:text-paper/70"
          )}
        >
          Assign Task
        </button>
      </div>

      {/* Tab Contents: Users */}
      {activeTab === "users" && (
        <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl space-y-4">
          <h3 className="font-display text-base text-paper">
            Registered Platform User Directory
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-brass/10 text-xs font-mono text-paper/40 tracking-wider">
                  <th className="pb-3 pr-4 font-normal">Full Name</th>
                  <th className="pb-3 pr-4">Email Address</th>
                  <th className="pb-3 pr-4">Role Profiling</th>
                  <th className="pb-3 pr-4 text-center">Status</th>
                  <th className="pb-3 pr-4 text-right">Date Joined</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brass/5">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-brass/5 transition-colors">
                    <td className="py-3.5 pr-4 font-semibold text-paper/85">{u.full_name || "—"}</td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-paper/50">{u.email}</td>
                    <td className="py-3.5 pr-4">
                      <span className="font-mono text-[9px] uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-brass/30 bg-brass/10 text-brass">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-center">
                      {u.is_verified ? (
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-seal-verified/30 bg-seal-verified/10 text-seal-verified">
                          <UserCheck size={10} /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-seal-flagged/30 bg-seal-flagged/10 text-seal-flagged">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs text-paper/40">
                      {new Date(u.created_at).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="py-3.5 text-right">
                      {currentAdmin?.id !== u.id ? (
                        <button
                          onClick={() => handleDelete(u.id)}
                          className="p-1.5 rounded hover:bg-seal-correction/10 text-paper/40 hover:text-seal-correction transition-all"
                          title="Remove user"
                        >
                          <Trash2 size={13} />
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono text-paper/30 italic mr-2">You</span>
                      )}
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-paper/40 font-mono">
                      No registered platform accounts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab Contents: Documents */}
      {activeTab === "documents" && (
        <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl space-y-4">
          <h3 className="font-display text-base text-paper">
            Repository Document Verification Ledger
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-brass/10 text-xs font-mono text-paper/40 tracking-wider">
                  <th className="pb-3 pr-4 font-normal">Document Name</th>
                  <th className="pb-3 pr-4 font-normal">Owner</th>
                  <th className="pb-3 pr-4 text-center">RAG Indexing</th>
                  <th className="pb-3 pr-4 text-center">Verification Status</th>
                  <th className="pb-3 text-right">Verification Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brass/5">
                {documents.map((d) => (
                  <tr key={d.id} className="hover:bg-brass/5 transition-colors">
                    <td className="py-3.5 pr-4 font-semibold text-paper/85 max-w-xs truncate flex items-center gap-2">
                      <FileText size={14} className="text-brass shrink-0" />
                      <span className="truncate" title={d.filename}>{d.filename}</span>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-paper/50">
                      {d.owner ? (
                        <span>{d.owner.full_name || d.owner.email}</span>
                      ) : (
                        <span className="text-paper/20 italic">Unknown</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 text-center">
                      <span className={clsx(
                        "text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full border",
                        d.status === "ready" ? "text-seal-verified bg-seal-verified/10 border-seal-verified/35" : "text-seal-flagged bg-seal-flagged/10 border-seal-flagged/35"
                      )}>
                        {d.status}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-center">
                      <span className={clsx(
                        "text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border",
                        d.verification_status === "verified"
                          ? "text-seal-verified bg-seal-verified/10 border-seal-verified/30"
                          : d.verification_status === "rejected"
                          ? "text-seal-correction bg-seal-correction/10 border-seal-correction/30"
                          : "text-paper/40 bg-paper/5 border-paper/10"
                      )}>
                        {d.verification_status || "unverified"}
                      </span>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleVerifyDocument(d.id, "verified")}
                          className="p-1 rounded bg-seal-verified/10 text-seal-verified border border-seal-verified/25 hover:bg-seal-verified hover:text-ink transition-all"
                          title="Verify document"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          onClick={() => handleVerifyDocument(d.id, "rejected")}
                          className="p-1 rounded bg-seal-correction/10 text-seal-correction border border-seal-correction/25 hover:bg-seal-correction hover:text-paper transition-all"
                          title="Reject document"
                        >
                          <XSquare size={12} />
                        </button>
                        <button
                          onClick={() => handleVerifyDocument(d.id, "unverified")}
                          className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-paper-dim border border-brass/25 text-brass hover:bg-brass/10 transition-all"
                          title="Reset status"
                        >
                          Reset
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {documents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-paper/40 font-mono">
                      No uploaded documents found in system records.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab Contents: Tasks list */}
      {activeTab === "tasks" && (
        <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl space-y-4">
          <h3 className="font-display text-base text-paper">
            System Operational Tasks Ledger
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-brass/10 text-xs font-mono text-paper/40 tracking-wider">
                  <th className="pb-3 pr-4 font-normal">Task Summary</th>
                  <th className="pb-3 pr-4 font-normal">Assigned To</th>
                  <th className="pb-3 pr-4 font-normal">Priority</th>
                  <th className="pb-3 pr-4 text-center">Status</th>
                  <th className="pb-3 pr-4 text-right">Due Date</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brass/5">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-brass/5 transition-colors">
                    <td className="py-3.5 pr-4 max-w-xs">
                      <p className="font-semibold text-paper/85 truncate">{t.title}</p>
                      {t.description && <p className="text-xs text-paper/40 truncate">{t.description}</p>}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-paper/50">{t.assigned_to_name}</td>
                    <td className="py-3.5 pr-4">
                      <span className={clsx(
                        "text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border",
                        t.priority === "high"
                          ? "text-rose-400 bg-rose-500/10 border-rose-500/30"
                          : t.priority === "medium"
                          ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
                          : "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                      )}>
                        {t.priority || "medium"}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-center">
                      <span className={clsx(
                        "text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border",
                        t.status === "completed"
                          ? "text-seal-verified bg-seal-verified/10 border-seal-verified/30"
                          : t.status === "in_progress"
                          ? "text-seal-flagged bg-seal-flagged/10 border-seal-flagged/30"
                          : "text-paper/45 bg-paper/5 border-paper/10"
                      )}>
                        {t.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono text-xs text-paper/40">
                      {t.due_date ? new Date(t.due_date).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-3.5 text-right">
                      <button
                        onClick={() => handleDeleteTask(t.id)}
                        className="p-1.5 rounded hover:bg-seal-correction/10 text-paper/40 hover:text-seal-correction transition-all"
                        title="Delete task"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
                {tasks.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-paper/40 font-mono">
                      No tasks assigned. Use the 'Assign Task' tab to delegate items.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab Contents: Assign Task Form */}
      {activeTab === "assign" && (
        <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl max-w-xl mx-auto">
          <h3 className="font-display text-lg text-paper mb-5 flex items-center gap-2">
            <ClipboardList size={18} className="text-brass" /> Assign Operational Task
          </h3>
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                Task Title
              </label>
              <input
                type="text"
                name="title"
                required
                value={assignFormData.title}
                onChange={handleAssignInputChange}
                className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 outline-none transition-all"
                placeholder="Verify manual updates for Q3"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                Task Description
              </label>
              <textarea
                name="description"
                rows={3}
                value={assignFormData.description}
                onChange={handleAssignInputChange}
                className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 outline-none transition-all resize-none"
                placeholder="Review and confirm facts listed in page 12 of manual PDF..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                  Assign To User
                </label>
                <select
                  name="assignedToId"
                  required
                  value={assignFormData.assignedToId}
                  onChange={handleAssignInputChange}
                  className="w-full px-4 py-2.5 bg-ink-100 border border-brass/10 rounded-md text-paper text-sm focus:border-brass/40 outline-none transition-all"
                >
                  <option value="" className="bg-[#112225] text-paper">Select staff member...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id} className="bg-[#112225] text-paper">
                      {u.full_name || u.email} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                  Priority
                </label>
                <select
                  name="priority"
                  required
                  value={assignFormData.priority}
                  onChange={handleAssignInputChange}
                  className="w-full px-4 py-2.5 bg-ink-100 border border-brass/10 rounded-md text-paper text-sm focus:border-brass/40 outline-none transition-all"
                >
                  <option value="low" className="bg-[#112225] text-paper">Low</option>
                  <option value="medium" className="bg-[#112225] text-paper">Medium</option>
                  <option value="high" className="bg-[#112225] text-paper">High</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                  Due Date
                </label>
                <input
                  type="date"
                  name="dueDate"
                  value={assignFormData.dueDate}
                  onChange={handleAssignInputChange}
                  className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm focus:border-brass/40 outline-none transition-all"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-seal-correction/15 border border-seal-correction/25 rounded text-xs text-seal-correction font-mono">
                {error}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 bg-brass text-ink font-semibold rounded-md hover:bg-brass/90 transition-all text-xs font-mono flex items-center justify-center gap-1.5 shadow-md shadow-brass/5"
              >
                {submitting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" /> Dispatching...
                  </>
                ) : (
                  "Create & Notify Assignee"
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAssignFormData({ title: "", description: "", assignedToId: "", dueDate: "", priority: "medium" });
                  setActiveTab("tasks");
                }}
                className="px-6 py-2.5 border border-brass/25 text-brass font-semibold rounded-md hover:bg-brass/5 transition-all text-xs font-mono"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Staff */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-6">
          <div className="w-full max-w-md glass-panel rounded-xl border border-brass/25 shadow-2xl p-6 relative">
            <button
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 right-4 text-paper/40 hover:text-paper"
            >
              <X size={16} />
            </button>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brass/70 mb-1">
              Administrator Access
            </p>
            <h2 className="font-display text-xl text-paper mb-5">
              Add New Staff Member
            </h2>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  name="fullName"
                  required
                  value={formData.fullName}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 outline-none transition-all"
                  placeholder="John Doe"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 outline-none transition-all"
                  placeholder="name@company.com"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                  Secret Password
                </label>
                <input
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  value={formData.password}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 outline-none transition-all"
                  placeholder="At least 8 characters"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                  Access Role
                </label>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2.5 bg-ink-100 border border-brass/10 rounded-md text-paper text-sm focus:border-brass/40 outline-none transition-all"
                >
                  <option value="user" className="bg-[#112225] text-paper">User (Standard Access)</option>
                  <option value="admin" className="bg-[#112225] text-paper">Admin (Full Control Access)</option>
                </select>
              </div>

              {error && (
                <div className="p-3 bg-seal-correction/15 border border-seal-correction/25 rounded text-xs text-seal-correction font-mono">
                  {error}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-brass text-ink font-semibold rounded-md hover:bg-brass/90 transition-all text-xs font-mono flex items-center justify-center gap-1.5 shadow-md shadow-brass/5"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Adding...
                    </>
                  ) : (
                    "Register Staff"
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 border border-brass/25 text-brass font-semibold rounded-md hover:bg-brass/5 transition-all text-xs font-mono"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}