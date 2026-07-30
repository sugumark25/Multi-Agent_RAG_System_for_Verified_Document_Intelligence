import { useEffect, useState } from "react";
import * as api from "../lib/api";
import { 
  BarChart3, 
  Clock, 
  Percent, 
  TrendingUp, 
  Activity, 
  Zap, 
  CheckCircle,
  FileCheck2
} from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: any;
  accentClass?: string;
}

function StatCard({ label, value, icon: Icon, accentClass }: StatCardProps) {
  return (
    <div className="glass-card flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <span className="font-mono text-[10px] uppercase tracking-wider text-paper/40">{label}</span>
        <div className="p-1.5 rounded bg-brass/10 border border-brass/25">
          <Icon size={14} className="text-brass" />
        </div>
      </div>
      <p className={`font-display text-3xl font-semibold ${accentClass || "text-paper"}`}>
        {value}
      </p>
    </div>
  );
}

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<any>(null);

  useEffect(() => {
    api.getAnalyticsSummary().then(setSummary).catch(() => {});
  }, []);

  if (!summary) {
    return (
      <div className="h-full flex items-center justify-center text-paper/40 font-mono text-sm">
        Loading system analytics...
      </div>
    );
  }

  const agentEntries = Object.entries(summary.agent_success_rates || {});

  return (
    <div className="h-full overflow-y-auto px-8 py-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass/70">
          System Ledger
        </p>
        <h1 className="font-display text-2xl text-paper mt-0.5">
          Analytics
        </h1>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard label="Indexed Files" value={summary.total_documents} icon={FileCheck2} />
        <StatCard label="Total Queries" value={summary.total_questions} icon={Activity} />
        <StatCard
          label="Avg Latency"
          value={`${Math.round(summary.avg_response_time_ms)}ms`}
          icon={Clock}
        />
        <StatCard
          label="Avg Confidence"
          value={`${Math.round(summary.avg_confidence * 100)}%`}
          icon={TrendingUp}
          accentClass="text-seal-verified"
        />
        <StatCard
          label="Efficacy Success"
          value={`${Math.round(summary.verification_success_rate * 100)}%`}
          icon={Percent}
          accentClass="text-seal-verified"
        />
      </div>

      {/* Middle Row: Agent Success & Latency Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Agent Success Card */}
        <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl">
          <h3 className="font-display text-base text-paper mb-5 flex items-center gap-2">
            <BarChart3 size={16} className="text-brass" /> Agent Success Distribution
          </h3>
          <div className="space-y-4">
            {agentEntries.map(([agent, rate]: [string, any]) => (
              <div key={agent} className="p-3.5 rounded-lg bg-ink-100/30 border border-brass/5">
                <div className="flex justify-between text-xs font-mono mb-2">
                  <span className="capitalize text-paper/80">{agent} Node</span>
                  <span className="text-brass">{Math.round(rate * 100)}%</span>
                </div>
                <div className="h-2 bg-[#152528] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-brass/50 to-seal-verified rounded-full transition-all"
                    style={{ width: `${rate * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {agentEntries.length === 0 && (
              <p className="text-xs text-paper/40 font-mono">
                No active agent pipeline rates logged.
              </p>
            )}
          </div>
        </div>

        {/* Latency Allocation */}
        <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl">
          <h3 className="font-display text-base text-paper mb-5 flex items-center gap-2">
            <Zap size={16} className="text-brass" /> Latency Step Allocation
          </h3>
          <div className="space-y-4">
            <LatencyRow label="Document Retrieval" desc="BM25 + Hybrid Vector Fetch" pct={15} />
            <LatencyRow label="Agent Research" desc="Llama-3.1 Answer Drafting" pct={55} />
            <LatencyRow label="Fact Verification" desc="Dual-Stage Contradiction Analysis" pct={25} />
            <LatencyRow label="Citation Extraction" desc="Metadata Grounding Generation" pct={5} />
          </div>
        </div>
      </div>

      {/* Feature: Efficacy Verification Logs */}
      <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl">
        <h3 className="font-display text-base text-paper mb-5 flex items-center gap-2">
          <CheckCircle size={16} className="text-brass" /> Grounding Efficacy Audit Log
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-brass/10 text-xs font-mono text-paper/40 tracking-wider">
                <th className="pb-3 pr-4 font-normal">Audit Event</th>
                <th className="pb-3 pr-4 font-normal text-right">Confidence</th>
                <th className="pb-3 pr-4 font-normal text-center">Verified Claims</th>
                <th className="pb-3 pr-4 font-normal text-center">Issues Flagged</th>
                <th className="pb-3 font-normal text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brass/5 text-sm">
              {summary.recent_verifications && summary.recent_verifications.map((v: any) => (
                <tr key={v.id} className="hover:bg-brass/5 transition-colors">
                  <td className="py-3.5 pr-4 font-mono text-xs max-w-md truncate text-paper/85">
                    {v.answer}
                  </td>
                  <td className={`py-3.5 pr-4 text-right font-mono text-xs font-bold ${
                    v.confidence >= 0.6 ? "text-seal-verified" : "text-seal-flagged"
                  }`}>
                    {Math.round(v.confidence * 100)}%
                  </td>
                  <td className="py-3.5 pr-4 text-center text-xs font-mono text-paper/60">
                    {v.verified_claims}
                  </td>
                  <td className={`py-3.5 pr-4 text-center text-xs font-mono font-bold ${
                    v.unsupported_claims > 0 ? "text-seal-correction" : "text-paper/40"
                  }`}>
                    {v.unsupported_claims > 0 ? `${v.unsupported_claims} ⚑` : "0"}
                  </td>
                  <td className="py-3.5 text-right font-mono text-xs text-paper/40">
                    {v.created_at ? new Date(v.created_at).toLocaleTimeString() : "—"}
                  </td>
                </tr>
              ))}
              {(!summary.recent_verifications || summary.recent_verifications.length === 0) && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-paper/40 font-mono">
                    No verification audits recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function LatencyRow({ label, desc, pct }: { label: string; desc: string; pct: number }) {
  return (
    <div className="flex items-center justify-between p-2 rounded bg-ink-100/20 border border-brass/5">
      <div>
        <p className="text-xs text-paper/90 font-mono font-semibold">{label}</p>
        <p className="text-[10px] text-paper/45 font-mono">{desc}</p>
      </div>
      <span className="text-xs font-mono text-brass">{pct}%</span>
    </div>
  );
}