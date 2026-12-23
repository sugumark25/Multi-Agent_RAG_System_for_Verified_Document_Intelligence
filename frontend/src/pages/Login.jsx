import { Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, BrainCircuit, CheckCircle2, FileText, Search, ShieldCheck, Sparkles } from "lucide-react";
import Brand from "../components/Brand";
import GoogleSignIn from "../components/GoogleSignIn";
import { useAuth } from "../auth/AuthContext";
import { Loading, Notice } from "../components/UI";

function LoginArt() {
  return <div className="login-art" aria-hidden="true">
    <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-orbit orbit-three"/>
    <div className="art-point point-a"/><div className="art-point point-b"/><div className="art-point point-c"/>
    <div className="art-card art-doc"><FileText size={20}/><div><b>Source document</b><span>Extract and index</span></div></div>
    <div className="art-card art-search"><Search size={20}/><div><b>Hybrid retrieval</b><span>BM25 + vector</span></div></div>
    <div className="art-core"><BrainCircuit size={48}/><span>RAG</span></div>
    <div className="art-card art-verify"><ShieldCheck size={20}/><div><b>Verification</b><span>Evidence checked</span></div></div>
    <div className="art-card art-answer"><CheckCircle2 size={20}/><div><b>Cited answer</b><span>Source grounded</span></div></div>
  </div>;
}

export default function Login() {
  const { user, login, loading, error, restore, logout } = useAuth();
  const navigate = useNavigate();
  if (loading) return <div className="auth-screen"><Loading label="Restoring session…"/></div>;
  if (user) return <Navigate to="/" replace/>;
  return <div className="login-page">
    <section className="login-visual">
      <Brand light/>
      <div className="login-visual-copy"><span className="eyebrow art-eyebrow"><Sparkles size={16}/> VERIFIED DOCUMENT INTELLIGENCE</span><h1>Turn documents<br/>into <em>trusted answers.</em></h1><p>Search your sources, ask meaningful questions, and inspect how every answer was verified.</p></div>
      <LoginArt/>
      <div className="login-features"><span><BookOpen size={17}/> Document-grounded chat</span><span><ShieldCheck size={17}/> Multi-agent verification</span></div>
    </section>
    <section className="login-form-side">
      <div className="login-mobile-brand"><Brand/></div>
      <div className="login-card">
        <div className="login-icon"><Sparkles size={29}/></div>
        <h2>Welcome to DocChat</h2>
        <p>Sign in with Google to access your personal document workspace.</p>
        {error ? <><Notice message={error}/><button className="button primary full" onClick={restore}>Retry connection <ArrowRight size={17}/></button><button className="button secondary full" onClick={logout}>Start a new session</button></> :
          <GoogleSignIn onAuthenticated={(session) => { login(session); navigate("/", { replace: true }); }}/>}
        <div className="login-note"><ShieldCheck size={18}/><span>Your first sign-in creates your account automatically. No password or emailed verification code is required.</span></div>
      </div>
      <footer>DocChat AI <span>·</span> Private document workspace</footer>
    </section>
  </div>;
}
