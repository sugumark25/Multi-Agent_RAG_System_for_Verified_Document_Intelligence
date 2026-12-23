import { RefreshCw } from "lucide-react";
import { api } from "../api/client";
import { AgentRates, ConfidencePanel, DocumentDonut, MetricCards, RecentVerifications } from "../components/AnalyticsCharts";
import { ErrorPanel, Loading, PageHeader } from "../components/UI";
import { useResource } from "../utils/useResource";
export default function Analytics() {
  const r = useResource(async signal => {
    const [summary, documents] = await Promise.all([api.analytics.summary(signal),api.documents.list(signal)]);
    return {summary,documents};
  });
  return <div className="page"><PageHeader title="Analytics" description="Measured activity and verification statistics for your workspace." actions={<button className="button secondary" onClick={()=>r.refresh()} disabled={r.loading}><RefreshCw size={16}/> Refresh</button>}/>
    {r.loading && !r.data ? <Loading/> : r.error && !r.data ? <ErrorPanel message={r.error} retry={r.refresh}/> : r.data && <>{r.error && <ErrorPanel message={r.error} retry={r.refresh}/>}<MetricCards data={r.data.summary}/><div className="chart-grid"><AgentRates data={r.data.summary}/><ConfidencePanel data={r.data.summary}/></div><div className="chart-grid"><DocumentDonut documents={r.data.documents}/><RecentVerifications data={r.data.summary}/></div></>}
  </div>;
}
