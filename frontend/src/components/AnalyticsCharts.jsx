import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Clock3, FileText, MessageSquare, ShieldCheck, Activity } from "lucide-react";
import { CardHeader, Empty, Status } from "./UI";
import { dateLabel, latency, number, percent } from "../utils/format";

const CHART_COLORS = ["#15867c", "#f4bc62", "#c9d5e0", "#e47777"];
export function MetricCards({ data, labels = {} }) {
  if (!data) return null;
  const entries = [
    [labels.docs || "Documents", number(data.total_documents), FileText, "teal"],
    ["Questions processed", number(data.total_questions), MessageSquare, "indigo"],
    ["Verification rate", percent(data.verification_success_rate) + "%", ShieldCheck, "mint"],
    ["Avg. response time", latency(data.avg_response_time_ms), Clock3, "amber"],
  ];
  return <div className="metric-grid">{entries.map(([label, value, Icon, color]) => <article className="metric-card" key={label}><div className={"metric-icon " + color}><Icon size={20}/></div><div className="metric-text"><span>{label}</span><strong>{value}</strong></div></article>)}</div>;
}

export function AgentRates({ data }) {
  const series = Object.entries(data?.agent_success_rates || {}).map(([agent, rate]) => ({ agent, rate: percent(rate) }));
  return <section className="panel chart-panel"><CardHeader title="Agent reliability" description="Share of executions not marked failed"/>
    {series.length ? <div className="bar-chart" style={{ height: Math.max(220, series.length*36+44) }}><ResponsiveContainer width="100%" height="100%"><BarChart data={series} layout="vertical" margin={{ top: 8, right: 15, left: 8, bottom: 0 }}>
      <CartesianGrid strokeDasharray="3 4" horizontal={false} stroke="#e2e8ee"/>
      <XAxis type="number" domain={[0,100]} tickFormatter={n => n+"%"} tick={{fill:"#708397",fontSize:11}} axisLine={false} tickLine={false}/>
      <YAxis type="category" dataKey="agent" width={114} tick={{fill:"#42566c",fontSize:12}} axisLine={false} tickLine={false}/>
      <Tooltip formatter={(v) => [v+"%", "Success rate"]} cursor={{ fill:"#edf4f4" }}/>
      <Bar dataKey="rate" fill="#16877e" radius={[0,5,5,0]} barSize={16} animationDuration={650}/>
    </BarChart></ResponsiveContainer></div> : <Empty icon={Activity} title="No agent executions yet" description="Ask a question to generate pipeline analytics."/>}
  </section>;
}

export function DocumentDonut({ documents }) {
  const series = [
    { name: "Ready", value: documents.filter(d=>d.status==="ready" && d.verification_status!=="integrity_failed").length },
    { name: "Processing", value: documents.filter(d=>d.status==="processing").length },
    { name: "Other", value: documents.filter(d=>!["ready","processing","failed"].includes(d.status)).length },
    { name: "Failed / integrity issue", value: documents.filter(d=>d.status==="failed" || (d.status==="ready" && d.verification_status==="integrity_failed")).length }
  ];
  return <section className="panel chart-panel"><CardHeader title="Document pipeline" description="Current processing status"/>
    {documents.length ? <div className="donut-wrap"><div className="donut-chart"><ResponsiveContainer width="100%" height={180}><PieChart><Pie data={series.filter(x=>x.value)} dataKey="value" nameKey="name" innerRadius={53} outerRadius={76} paddingAngle={3} animationDuration={700}>{series.filter(x=>x.value).map(x=><Cell key={x.name} fill={CHART_COLORS[series.findIndex(v=>v.name===x.name)]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div className="donut-center"><strong>{documents.length}</strong><small>Documents</small></div></div><div className="chart-legend">{series.map((x,i)=><div key={x.name}><span style={{background:CHART_COLORS[i]}}/><label>{x.name}</label><b>{x.value}</b></div>)}</div></div> : <Empty icon={FileText} title="No documents yet" description="Upload a PDF to see its processing status."/>}
  </section>;
}

export function ConfidencePanel({ data }) {
  if (!data) return null;
  return <section className="panel chart-panel"><CardHeader title="Answer confidence" description="Average backend verifier score; not a calibrated accuracy percentage"/>
    <div className="confidence-overview"><div className="confidence-large"><strong>{percent(data.avg_confidence)}%</strong><span>Mean score</span></div><div className="progress-track"><span style={{width:percent(data.avg_confidence)+"%"}}/></div></div>
    <div className="confidence-overview"><div className="confidence-large"><strong>{percent(data.verification_success_rate)}%</strong><span>Verified of attempted answers</span></div><div className="progress-track verification-track"><span style={{width:percent(data.verification_success_rate)+"%"}}/></div></div>
    <p className="caption">The backend average includes answers with zero confidence. A score is not proof that a claim is true.</p>
  </section>;
}

export function RecentVerifications({ data }) {
  const rows = data?.recent_verifications || [];
  return <section className="panel"><CardHeader title="Recent verifications" description="Latest document-grounded responses"/>
    {rows.length ? <div className="verification-list">{rows.map(row=><div className="verification-row" key={row.id}><div><p>{row.answer}</p><small>{dateLabel(row.created_at,true)} · {number(row.verified_claims)} supported / {number(row.unsupported_claims)} unsupported claims</small></div><div className="row-end"><Status value={row.verification_status}/><span>{percent(row.confidence)}% score</span></div></div>)}</div> : <Empty icon={ShieldCheck} title="No verification history" description="Start a document chat to see verification results."/>}
  </section>;
}
