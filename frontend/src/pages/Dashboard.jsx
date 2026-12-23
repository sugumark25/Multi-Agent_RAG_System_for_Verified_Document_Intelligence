import { ArrowRight, ArrowUpRight, FileText, MessageSquare, Plus, RefreshCw, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { AgentRates, DocumentDonut, MetricCards, RecentVerifications } from "../components/AnalyticsCharts";
import { CardHeader, Empty, ErrorPanel, Loading, PageHeader, Status } from "../components/UI";
import { dateLabel, isReady } from "../utils/format";
import { useResource } from "../utils/useResource";

export default function Dashboard() {
  const { user } = useAuth();
  const resource = useResource(async signal => {
    const [summary, documents, chats] = await Promise.all([api.analytics.summary(signal), api.documents.list(signal), api.chat.list(signal)]);
    return { summary, documents, chats };
  });
  const data = resource.data;
  return <div className="page dashboard-page">
    <PageHeader title={"Welcome, " + user.full_name.split(" ")[0] + "."} description="Your documents, conversations and verification activity in one workspace." actions={<button className="button secondary" onClick={()=>resource.refresh()} disabled={resource.loading}><RefreshCw size={16}/> Refresh</button>}/>
    <section className="hero-banner"><div className="hero-copy"><div className="hero-tag"><Sparkles size={15}/> Document intelligence</div><h2>Ask. Retrieve. Verify.</h2><p>Build answers from your source documents, with a transparent verification pipeline and traceable citations.</p><div className="hero-actions"><Link className="button hero-primary" to="/chat"><Plus size={18}/> Start a conversation <ArrowRight size={16}/></Link><Link className="button hero-secondary" to="/documents"><UploadCloud size={18}/> Upload PDF</Link></div></div>
      <div className="hero-art" aria-hidden="true"><div className="hero-ring ring-1"/><div className="hero-ring ring-2"/><span className="hero-node n1"><FileText size={22}/></span><span className="hero-node n2"><MessageSquare size={21}/></span><span className="hero-node n3"><ShieldCheck size={25}/></span><span className="hero-core"><Sparkles size={37}/></span><i className="hero-dot d1"/><i className="hero-dot d2"/></div>
    </section>
    {resource.loading && !data ? <Loading/> : resource.error && !data ? <ErrorPanel message={resource.error} retry={resource.refresh}/> : data && <>
      {resource.error && <ErrorPanel message={resource.error} retry={resource.refresh}/>}
      <MetricCards data={data.summary}/>
      <div className="chart-grid"><AgentRates data={data.summary}/><DocumentDonut documents={data.documents}/></div>
      <div className="dashboard-bottom">
        <section className="panel"><CardHeader title="Recent conversations" description="Continue where you left off" actions={<Link className="text-link" to="/chat">All chats <ArrowUpRight size={15}/></Link>}/>
          {data.chats.length ? <div className="list-rows">{data.chats.slice(0,5).map(chat=><Link to={"/chat/"+chat.id} key={chat.id} className="list-row"><span className="row-icon"><MessageSquare size={18}/></span><span className="truncate"><b>{chat.title}</b><small>{dateLabel(chat.created_at)}</small></span><ArrowRight size={17}/></Link>)}</div> : <Empty icon={MessageSquare} title="Start the conversation" description="Your chat history will appear here." action={<Link className="button secondary" to="/chat">New chat</Link>}/>}
        </section>
        <section className="panel"><CardHeader title="Recent documents" description={data.documents.filter(isReady).length + " ready for retrieval"} actions={<Link className="text-link" to="/documents">All documents <ArrowUpRight size={15}/></Link>}/>
          {data.documents.length ? <div className="list-rows">{data.documents.slice(0,5).map(doc=><Link to="/documents" className="list-row" key={doc.id}><span className="row-icon pdf"><FileText size={19}/></span><span className="truncate"><b>{doc.filename}</b><small>{doc.num_pages || 0} pages · {dateLabel(doc.created_at)}</small></span><Status value={doc.status}/></Link>)}</div> : <Empty icon={FileText} title="Your library is empty" description="Add your first searchable PDF." action={<Link className="button secondary" to="/documents">Upload a document</Link>}/>}
        </section>
      </div>
      <RecentVerifications data={data.summary}/>
    </>}
  </div>;
}
