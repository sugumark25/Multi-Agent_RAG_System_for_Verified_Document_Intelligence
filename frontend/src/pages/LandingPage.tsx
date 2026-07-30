import { Link } from "react-router-dom";
import { FileText, Brain, Shield, Zap } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#071113] relative overflow-hidden bg-cover bg-center bg-no-repeat" style={{ backgroundImage: "linear-gradient(rgba(7, 17, 19, 0.85), rgba(7, 17, 19, 0.95)), url('/rag_portal_bg.png')" }}>
      {/* Background glow shapes */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brass/5 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-seal-verified/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Navigation */}
      <nav className="flex justify-between items-center p-6 max-w-6xl mx-auto relative z-10">
        <div className="text-2xl font-bold text-brass font-display tracking-wide">DocChat</div>
        <div className="flex gap-4 items-center">
          <Link to="/login" className="px-4 py-2 text-paper/70 hover:text-brass transition text-sm font-mono">
            Sign In
          </Link>
          <Link
            to="/register"
            className="px-4 py-2 bg-brass text-ink rounded-md hover:bg-brass/90 hover:scale-[1.02] transition font-medium text-sm font-mono"
          >
            Get Started
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-6 py-24 text-center relative z-10">
        <h1 className="text-5xl md:text-6xl font-bold text-paper font-display tracking-tight mb-6">
          Multi-Agent <span className="text-transparent bg-clip-text bg-gradient-to-r from-brass via-paper to-brass/80">Document Intelligence</span>
        </h1>
        <p className="text-lg md:text-xl text-paper/60 mb-10 max-w-2xl mx-auto leading-relaxed">
          Upload complex documents, ask queries, and receive verified, fully grounded answers backed by our advanced multi-agent retrieval and citation pipeline.
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            to="/register"
            className="px-8 py-3.5 bg-brass text-ink rounded-md hover:bg-brass/90 hover:scale-[1.02] transition font-semibold text-base font-mono shadow-lg shadow-brass/10"
          >
            Start Free →
          </Link>
          <Link
            to="/login"
            className="px-8 py-3.5 border border-brass/50 text-brass rounded-md hover:bg-brass/10 hover:border-brass transition font-semibold text-base font-mono"
          >
            Sign In
          </Link>
        </div>
      </section>

      {/* Features Section */}
      <section className="max-w-6xl mx-auto px-6 py-20 relative z-10">
        <h2 className="text-3xl font-display text-center text-paper mb-12">System Efficacy Features</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Feature
            icon={FileText}
            title="Smart Ingestion"
            description="Upload PDFs and extract text with page tracking and metadata extraction."
          />
          <Feature
            icon={Brain}
            title="Multi-Agent AI"
            description="Parallel agents execute retrieval, research, verification, correction, and citation."
          />
          <Feature
            icon={Shield}
            title="Verified Answers"
            description="Every response is cross-examined by the verifier and stamped with a seal."
          />
          <Feature
            icon={Zap}
            title="Real-Time Chat"
            description="Engage in low-latency chat sessions targeting document groups."
          />
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 bg-brass/5 border-y border-brass/10 py-20 mt-10">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-display text-paper mb-4">Ready to unlock document intelligence?</h2>
          <p className="text-base text-paper/60 mb-8 max-w-xl mx-auto">
            Experience verified insights from your source materials. Seeded admin account is ready to evaluate immediately.
          </p>
          <Link
            to="/register"
            className="inline-block px-8 py-3.5 bg-brass text-ink rounded-md hover:bg-brass/90 hover:scale-[1.02] transition font-semibold text-base font-mono shadow-lg shadow-brass/10"
          >
            Create Your Free Account
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-ink-100 border-t border-brass/10 text-paper/40 py-8 relative z-10">
        <div className="max-w-6xl mx-auto px-6 text-center text-xs font-mono">
          <p>&copy; 2026 DocChat AI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="glass-card hover:translate-y-[-4px] transition-all duration-300">
      <div className="w-12 h-12 rounded-lg bg-brass/10 flex items-center justify-center mb-5 border border-brass/25">
        <Icon className="w-6 h-6 text-brass" />
      </div>
      <h3 className="text-lg font-display text-paper mb-2">{title}</h3>
      <p className="text-sm text-paper/60 leading-relaxed">{description}</p>
    </div>
  );
}
