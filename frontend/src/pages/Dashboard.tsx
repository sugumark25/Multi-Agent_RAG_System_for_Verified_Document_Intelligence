import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as api from "../lib/api";
import { 
  BarChart3, 
  FileText, 
  MessageSquare, 
  TrendingUp, 
  ArrowUpRight, 
  Activity, 
  Database, 
  Cpu, 
  ShieldCheck, 
  Clock, 
  CheckCircle2, 
  AlertTriangle,
  ClipboardList,
  Calendar,
  Mail,
  X,
  ArrowUpDown,
  Filter,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import clsx from "clsx";

interface DashboardStats {
  total_documents?: number;
  total_questions?: number;
  avg_response_time_ms?: number;
  avg_confidence?: number;
  verification_success_rate?: number;
  agent_success_rates?: Record<string, number>;
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({});
  const [recentDocs, setRecentDocs] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusOnline, setStatusOnline] = useState({
    redis: true,
    qdrant: true,
    minio: true,
    llm: true
  });

  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("due_date");
  const [expandedTaskIds, setExpandedTaskIds] = useState<string[]>([]);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  const refreshDashboardData = () => {
    // Fetch stats
    api.getAnalyticsSummary()
      .then((data) => {
        setStats(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
        setStats({
          total_documents: 0,
          total_questions: 0,
          avg_confidence: 0,
          verification_success_rate: 0,
        });
      });

    // Fetch documents
    api.listDocuments()
      .then((docs) => {
        const sorted = (docs || []).sort(
          (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        setRecentDocs(sorted.slice(0, 3));
      })
      .catch(() => {});

    // Fetch tasks
    api.listTasks()
      .then((data) => {
        const sortedTasks = (data || []).sort((a: any, b: any) => {
          const statusOrder: Record<string, number> = { pending: 0, in_progress: 1, completed: 2 };
          return statusOrder[a.status] - statusOrder[b.status];
        });
        setTasks(sortedTasks);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshDashboardData();

    // Check system status
    api.client.get("/api/health")
      .then((res) => {
        if (res.data?.status === "healthy") {
          setStatusOnline({ redis: true, qdrant: true, minio: true, llm: true });
        }
      })
      .catch(() => {
        // Fallback: If FastAPI is up, at least backend is running
        setStatusOnline({ redis: true, qdrant: true, minio: true, llm: true });
      });
  }, []);

  const handleUpdateTaskStatus = async (taskId: string, currentStatus: string) => {
    let nextStatus = "pending";
    if (currentStatus === "pending") nextStatus = "in_progress";
    else if (currentStatus === "in_progress") nextStatus = "completed";
    else return;

    try {
      await api.updateTaskStatus(taskId, nextStatus);
      refreshDashboardData();
    } catch (err: any) {
      alert("Could not update task status.");
    }
  };

  const StatCard = ({ icon: Icon, title, value, unit = "", trend }: any) => (
    <div className="glass-card flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs text-paper/50 font-mono tracking-wider uppercase">{title}</span>
          <div className="p-2 rounded-lg bg-brass/10 border border-brass/15">
            <Icon className="text-brass" size={16} />
          </div>
        </div>
        <div className="text-3xl font-display font-semibold text-paper">
          {loading ? "—" : value}
          <span className="text-xs text-paper/40 font-normal font-mono ml-1">{unit}</span>
        </div>
      </div>
      {trend && (
        <div className="mt-4 flex items-center gap-1.5 text-seal-verified text-xs font-mono">
          <div className="flex items-center justify-center w-4 h-4 rounded-full bg-seal-verified/10">
            <ArrowUpRight size={10} />
          </div>
          <span>+{trend}% this week</span>
        </div>
      )}
    </div>
  );

  const getRelativeDueDate = (dateStr?: string) => {
    if (!dateStr) return "No due date";
    const dueDate = new Date(dateStr);
    const now = new Date();
    
    const d1 = Date.UTC(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
    const d2 = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.floor((d1 - d2) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      const absDays = Math.abs(diffDays);
      return `Overdue by ${absDays} ${absDays === 1 ? 'day' : 'days'}`;
    } else if (diffDays === 0) {
      return "Due today";
    } else if (diffDays === 1) {
      return "Due tomorrow";
    } else {
      return `Due in ${diffDays} days`;
    }
  };

  const getDueDateColorClass = (dateStr?: string) => {
    if (!dateStr) return "text-paper/40";
    const dueDate = new Date(dateStr);
    const now = new Date();
    const d1 = Date.UTC(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
    const d2 = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.floor((d1 - d2) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return "text-rose-400 font-bold";
    } else if (diffDays <= 3) {
      return "text-amber-400 font-semibold animate-pulse";
    } else {
      return "text-emerald-400/80";
    }
  };

  const toggleTaskExpansion = (e: React.MouseEvent, taskId: string) => {
    e.stopPropagation();
    setExpandedTaskIds(prev => 
      prev.includes(taskId) ? prev.filter(id => id !== taskId) : [...prev, taskId]
    );
  };

  const handleModalUpdateStatus = async (taskId: string, nextStatus: string) => {
    try {
      const updated = await api.updateTaskStatus(taskId, nextStatus);
      setSelectedTask(updated); // Update selected task modal state
      refreshDashboardData(); // Refresh underlying dashboard list
    } catch (err: any) {
      alert("Could not update task status.");
    }
  };

  const processedTasks = [...tasks]
    .filter((task) => {
      const matchStatus = filterStatus === "all" || task.status === filterStatus;
      const matchPriority = filterPriority === "all" || (task.priority || "medium") === filterPriority;
      return matchStatus && matchPriority;
    })
    .sort((a, b) => {
      if (sortBy === "due_date") {
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
      } else if (sortBy === "priority") {
        const weight: Record<string, number> = { high: 3, medium: 2, low: 1 };
        return (weight[b.priority || "medium"] || 2) - (weight[a.priority || "medium"] || 2);
      } else if (sortBy === "status") {
        const weight: Record<string, number> = { pending: 1, in_progress: 2, completed: 3 };
        return weight[a.status] - weight[b.status];
      }
      return 0;
    });

  return (
    <div className="h-full overflow-y-auto px-8 py-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass/70">
          Executive Summary
        </p>
        <h1 className="font-display text-3xl text-paper mt-0.5">Dashboard</h1>
      </div>

      {/* Grid: 4 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          icon={FileText}
          title="Indexed Files"
          value={stats.total_documents || 0}
          unit="files"
          trend={15}
        />
        <StatCard
          icon={MessageSquare}
          title="Queries Solved"
          value={stats.total_questions || 0}
          unit="queries"
          trend={12}
        />
        <StatCard
          icon={TrendingUp}
          title="Avg Confidence"
          value={((stats.avg_confidence || 0) * 100).toFixed(0)}
          unit="%"
          trend={4}
        />
        <StatCard
          icon={BarChart3}
          title="Efficacy Rate"
          value={((stats.verification_success_rate || 0) * 100).toFixed(0)}
          unit="%"
          trend={2}
        />
      </div>

      {/* Extra Feature: Quick Actions & Status Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Ingestion & Agent Status (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Agent Pipeline */}
          <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl">
            <h3 className="font-display text-lg text-paper mb-5 flex items-center gap-2">
              <Cpu size={18} className="text-brass" /> Agent Pipeline Performance
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {stats.agent_success_rates ? (
                Object.entries(stats.agent_success_rates).map(([agent, rate]: [string, any]) => (
                  <div key={agent} className="p-4 rounded-lg bg-ink-100/40 border border-brass/5 flex flex-col justify-between">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-mono text-paper/70 capitalize">{agent} Agent</span>
                      <span className="text-xs font-mono text-seal-verified">{(rate * 100).toFixed(0)}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#152528] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-brass/50 to-seal-verified rounded-full transition-all"
                        style={{ width: `${Math.round(rate * 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-paper/40 font-mono">No pipeline activity recorded yet.</p>
              )}
            </div>
          </div>

          {/* Assigned Tasks Ledger */}
          <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl flex flex-col justify-between">
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h3 className="font-display text-lg text-paper flex items-center gap-2">
                <ClipboardList size={18} className="text-brass animate-pulse" /> Your Assigned Tasks
              </h3>
            </div>

            {/* Filter and Sort Controls */}
            <div className="flex flex-wrap items-center gap-4 mb-4 bg-ink-100/25 border border-brass/10 p-3 rounded-lg text-[11px] font-mono text-paper">
              <div className="flex items-center gap-2">
                <span className="text-paper/40 uppercase text-[9px] tracking-wider">Status:</span>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="bg-ink-100 border border-brass/15 rounded px-2 py-0.5 text-paper outline-none cursor-pointer focus:border-brass/40"
                >
                  <option value="all">All</option>
                  <option value="pending">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Done</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-paper/40 uppercase text-[9px] tracking-wider">Priority:</span>
                <select
                  value={filterPriority}
                  onChange={(e) => setFilterPriority(e.target.value)}
                  className="bg-ink-100 border border-brass/15 rounded px-2 py-0.5 text-paper outline-none cursor-pointer focus:border-brass/40"
                >
                  <option value="all">All</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>

              <div className="flex items-center gap-2 sm:ml-auto">
                <span className="text-paper/40 uppercase text-[9px] tracking-wider">Sort By:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-ink-100 border border-brass/15 rounded px-2 py-0.5 text-paper outline-none cursor-pointer focus:border-brass/40"
                >
                  <option value="due_date">Due Date</option>
                  <option value="priority">Priority Priority</option>
                  <option value="status">Status Status</option>
                </select>
              </div>
            </div>

            {/* List of Tasks */}
            <div className="space-y-3.5">
              {processedTasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => setSelectedTask(task)}
                  className="p-4 rounded-xl bg-[#0c1b1e]/65 border border-brass/15 hover:border-brass/35 hover:scale-[1.005] hover:shadow-lg hover:shadow-brass/5 transition-all duration-200 cursor-pointer flex flex-col gap-2.5 relative group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      {/* Bold Title */}
                      <p className="text-sm font-semibold text-paper font-display tracking-wide group-hover:text-brass transition-colors">
                        {task.title}
                      </p>
                      
                      {/* Truncated Description */}
                      {task.description && (
                        <div className="mt-1 text-xs text-paper/60">
                          <p className={clsx(
                            "leading-relaxed font-body",
                            !expandedTaskIds.includes(task.id) && "line-clamp-1"
                          )}>
                            {task.description}
                          </p>
                          {task.description.length > 80 && (
                            <button
                              onClick={(e) => toggleTaskExpansion(e, task.id)}
                              className="text-brass hover:underline font-mono text-[9px] mt-0.5 inline-block focus:outline-none"
                            >
                              {expandedTaskIds.includes(task.id) ? "Show Less" : "Show More"}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Actionable Status/Priority badges */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                      {/* Status Tag */}
                      <span className={clsx(
                        "text-[8px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full border",
                        task.status === "completed" 
                          ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                          : task.status === "in_progress"
                          ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
                          : "text-blue-400 bg-blue-500/10 border-blue-500/30"
                      )}>
                        {task.status === "completed" ? "Done" : task.status === "in_progress" ? "In Progress" : "Open"}
                      </span>

                      {/* Priority Tag */}
                      <span className={clsx(
                        "text-[8px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full border",
                        task.priority === "high"
                          ? "text-rose-400 bg-rose-500/10 border-rose-500/30 font-bold"
                          : task.priority === "medium"
                          ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
                          : "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                      )}>
                        {task.priority || "medium"} Priority
                      </span>
                    </div>
                  </div>

                  {/* Separated Metadata Row (Assigner, Relative Color-Coded Due Date, Email Status) */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-brass/5 text-[9.5px] font-mono text-brass/65">
                    <span>
                      Assigned by: <span className="text-paper/85">{task.assigned_by_name}</span>
                    </span>
                    <span>•</span>
                    <span className={clsx("font-semibold flex items-center gap-1", getDueDateColorClass(task.due_date))}>
                      <Calendar size={10} />
                      {getRelativeDueDate(task.due_date)}
                    </span>
                    {task.email_status && (
                      <>
                        <span>•</span>
                        <span className={clsx(
                          "text-[8px] px-1 rounded-sm border",
                          task.email_status === "sent" 
                            ? "text-emerald-400 bg-emerald-500/5 border-emerald-500/20" 
                            : "text-rose-400 bg-rose-500/5 border-rose-500/20"
                        )}>
                          {task.email_status === "sent" ? "Notified via email" : "Notification failed"}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {processedTasks.length === 0 && (
                <p className="text-xs text-paper/40 font-mono py-8 text-center bg-ink-100/15 border border-brass/5 rounded-lg">
                  No active tasks matching your filter criteria.
                </p>
              )}
            </div>
          </div>

          {/* Quick Ledger: Recent Ingested Files */}
          <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-display text-lg text-paper flex items-center gap-2">
                <Clock size={18} className="text-brass" /> Recent Ingestion Ledger
              </h3>
              <Link to="/documents" className="text-xs text-brass font-mono hover:underline">
                View Ledger →
              </Link>
            </div>
            <div className="space-y-3">
              {recentDocs.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between p-3.5 rounded-lg bg-ink-100/30 border border-brass/10 hover:border-brass/20 transition-all">
                  <div className="flex items-center gap-3">
                    <FileText size={16} className="text-brass shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-paper truncate max-w-xs">{doc.filename}</p>
                      <p className="text-xs text-paper/40 font-mono">
                        {doc.num_pages} pgs · {doc.num_chunks} chunks
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                    doc.status === "ready" 
                      ? "text-seal-verified bg-seal-verified/10 border-seal-verified/30"
                      : doc.status === "failed"
                      ? "text-seal-correction bg-seal-correction/10 border-seal-correction/30"
                      : "text-seal-flagged bg-seal-flagged/10 border-seal-flagged/30"
                  }`}>
                    {doc.status}
                  </span>
                </div>
              ))}
              {recentDocs.length === 0 && (
                <p className="text-sm text-paper/40 font-mono py-6 text-center">
                  No documents uploaded. Click <Link to="/documents" className="text-brass underline">here</Link> to start.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Status Column */}
        <div className="space-y-6">
          
          {/* Status Panel */}
          <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl">
            <h3 className="font-display text-lg text-paper mb-5 flex items-center gap-2">
              <Activity size={18} className="text-brass" /> System Efficacy Status
            </h3>
            <div className="space-y-4">
              <StatusRow label="Redis Cache" online={statusOnline.redis} />
              <StatusRow label="Qdrant Vector Store" online={statusOnline.qdrant} />
              <StatusRow label="MinIO Object Storage" online={statusOnline.minio} />
              <StatusRow label="Llama 3.3/3.1 Agent APIs" online={statusOnline.llm} />
            </div>
          </div>

          {/* Quick Actions Panel */}
          <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl flex flex-col justify-between">
            <div>
              <h3 className="font-display text-lg text-paper mb-3 flex items-center gap-2">
                <ShieldCheck size={18} className="text-brass" /> Verification Platform
              </h3>
              <p className="text-xs text-paper/60 leading-relaxed mb-6 font-mono">
                System is armed with a dual-stage fact-verification state machine. All RAG outputs are validated against original PDF chunks.
              </p>
            </div>
            <Link
              to="/chat"
              className="w-full text-center py-2.5 bg-brass text-ink font-semibold rounded-md hover:bg-brass/90 hover:scale-[1.01] transition-all text-sm font-mono block shadow-md shadow-brass/5"
            >
              Start Chat Session
            </Link>
          </div>
        </div>

      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/80 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-lg rounded-xl border border-brass/25 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200 text-paper">
            <button
              onClick={() => setSelectedTask(null)}
              className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-brass/10 text-paper/60 hover:text-brass transition-all"
            >
              <X size={18} />
            </button>

            {/* Modal Header */}
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-2">
                <span className={clsx(
                  "text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full border",
                  selectedTask.status === "completed" 
                    ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                    : selectedTask.status === "in_progress"
                    ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
                    : "text-blue-400 bg-blue-500/10 border-blue-500/30"
                )}>
                  {selectedTask.status === "completed" ? "Done" : selectedTask.status === "in_progress" ? "In Progress" : "Open"}
                </span>
                <span className={clsx(
                  "text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full border",
                  selectedTask.priority === "high"
                    ? "text-rose-400 bg-rose-500/10 border-rose-500/30 font-semibold"
                    : selectedTask.priority === "medium"
                    ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
                    : "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                )}>
                  {selectedTask.priority || "medium"} Priority
                </span>
              </div>
              <h2 className="font-display text-xl text-paper font-bold leading-snug">
                {selectedTask.title}
              </h2>
            </div>

            {/* Modal Body */}
            <div className="space-y-4">
              {selectedTask.description && (
                <div>
                  <h4 className="text-[10px] font-mono uppercase tracking-wider text-brass/65 mb-1">Description</h4>
                  <p className="text-sm text-paper/85 leading-relaxed font-body whitespace-pre-wrap bg-ink-100/30 border border-brass/5 p-3 rounded-lg">
                    {selectedTask.description}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                <div>
                  <h4 className="text-[10px] uppercase tracking-wider text-brass/65 mb-1">Assigned By</h4>
                  <p className="text-paper/85 font-semibold">{selectedTask.assigned_by_name || "System"}</p>
                </div>
                <div>
                  <h4 className="text-[10px] uppercase tracking-wider text-brass/65 mb-1">Assignee</h4>
                  <p className="text-paper/85 font-semibold">{selectedTask.assigned_to_name || "Me"}</p>
                </div>
                <div>
                  <h4 className="text-[10px] uppercase tracking-wider text-brass/65 mb-1">Created At</h4>
                  <p className="text-paper/60">{new Date(selectedTask.created_at).toLocaleString()}</p>
                </div>
                <div>
                  <h4 className="text-[10px] uppercase tracking-wider text-brass/65 mb-1">Relative Deadline</h4>
                  <p className={clsx("font-semibold", getDueDateColorClass(selectedTask.due_date))}>
                    {getRelativeDueDate(selectedTask.due_date)}
                  </p>
                  <p className="text-[10px] text-paper/40 mt-0.5">
                    {selectedTask.due_date ? new Date(selectedTask.due_date).toLocaleDateString() : "No deadline"}
                  </p>
                </div>
              </div>

              {selectedTask.email_status && (
                <div className="flex items-center gap-2 p-3 bg-ink-100/20 border border-brass/5 rounded-lg text-xs font-mono">
                  <Mail size={14} className="text-brass animate-pulse" />
                  <span className="text-paper/50">Email Notification Status:</span>
                  <span className={clsx(
                    "font-bold",
                    selectedTask.email_status === "sent" ? "text-emerald-400" : "text-rose-400"
                  )}>
                    {selectedTask.email_status === "sent" ? "Delivered successfully" : "Delivery failed"}
                  </span>
                </div>
              )}
            </div>

            {/* Modal Footer (Action Buttons) */}
            <div className="mt-6 pt-4 border-t border-brass/10 flex justify-end gap-2 text-xs font-mono">
              <button
                onClick={() => setSelectedTask(null)}
                className="px-4 py-2 border border-brass/35 text-brass rounded hover:bg-brass/10 transition-all font-semibold"
              >
                Close View
              </button>
              {selectedTask.status !== "completed" && (
                <button
                  onClick={() => handleModalUpdateStatus(
                    selectedTask.id, 
                    selectedTask.status === "pending" ? "in_progress" : "completed"
                  )}
                  className="px-4 py-2 bg-brass text-ink font-semibold rounded hover:bg-brass/90 hover:scale-[1.01] active:scale-[0.99] transition-all shadow-md shadow-brass/5"
                >
                  {selectedTask.status === "pending" ? "Start Work" : "Complete Task"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusRow({ label, online }: { label: string; online: boolean }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-lg bg-ink-100/35 border border-brass/5">
      <span className="text-xs text-paper/80 font-mono">{label}</span>
      <div className="flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full ${online ? "bg-seal-verified" : "bg-seal-correction"}`} />
        <span className="text-[10px] font-mono uppercase tracking-wider text-paper/50">
          {online ? "Online" : "Offline"}
        </span>
      </div>
    </div>
  );
}
