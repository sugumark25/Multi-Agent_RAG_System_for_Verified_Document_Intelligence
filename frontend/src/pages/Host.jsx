import { AlertCircle, ClipboardList, FileWarning, RefreshCw, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { AgentRates, MetricCards } from "../components/AnalyticsCharts";
import { CardHeader, ErrorPanel, Loading, PageHeader, Status } from "../components/UI";
import { friendly, number } from "../utils/format";
import { useResource } from "../utils/useResource";

export default function Host(){
  const r=useResource(async signal=>{const [overview,services]=await Promise.all([api.host.overview(signal),api.health.services(signal)]);return {overview,services}});
  const d=r.data;
  return <div className="page"><PageHeader title="System overview" description="Host-only operational metrics and backend service status. User document content remains private." actions={<><button className="button secondary" disabled={r.loading} onClick={()=>r.refresh()}><RefreshCw size={16}/> Refresh</button><Link to="/tasks" className="button primary">Manage tasks</Link></>}/>
  {r.loading&&!d?<Loading/>:r.error&&!d?<ErrorPanel message={r.error} retry={r.refresh}/>:d&&<>{r.error&&<ErrorPanel message={r.error} retry={r.refresh}/>}<div className="metric-grid">{[["Verified users",d.overview.verified_users,Users,"teal"],["Failed documents",d.overview.failed_documents,FileWarning,"amber"],["Failed queries",d.overview.failed_queries,AlertCircle,"indigo"],["Pending tasks",d.overview.pending_tasks,ClipboardList,"mint"]].map(([label,value,Icon,color])=><article className="metric-card" key={label}><div className={"metric-icon "+color}><Icon size={20}/></div><div className="metric-text"><span>{label}</span><strong>{number(value)}</strong></div></article>)}</div><MetricCards data={d.overview} labels={{docs:"Total documents"}}/><div className="chart-grid"><section className="panel"><CardHeader title="Backend services" description="Service status returned by FastAPI"/><div className="service-list">{Object.entries(d.services).map(([key,value])=><div className="service-row" key={key}><b>{friendly(key)}</b><Status value={String(value)}/></div>)}</div><p className="caption">Configured services may not have been tested for connectivity. Optional services may be disabled.</p></section><AgentRates data={d.overview}/></div></>}
  </div>;
}
