import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ShieldCheck, User, Mail, Lock, Loader2, KeyRound } from "lucide-react";
import { verifyEmail } from "../lib/api";

export default function Register() {
  const { register, completeVerification } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsVerify, setNeedsVerify] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await register(email, password, fullName);
      if (res && res.user && !res.user.is_verified) {
        setNeedsVerify(true);
      } else {
        navigate("/dashboard");
      }
    } catch (err: any) {
      const errorMsg = err instanceof Error 
        ? err.message 
        : err?.response?.data?.detail || "Could not create that account.";
      setError(errorMsg);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await verifyEmail(email, otpCode);
      completeVerification(res);
      navigate("/dashboard");
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || "Invalid verification code. Please check and try again.";
      setError(errorMsg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#071113] flex items-center justify-center px-6 relative overflow-hidden bg-cover bg-center bg-no-repeat" style={{ backgroundImage: "linear-gradient(rgba(7, 17, 19, 0.8), rgba(7, 17, 19, 0.9)), url('/rag_portal_bg.png')" }}>
      {/* Background glow backdrops */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-brass/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="flex items-center gap-2 mb-8 justify-center">
          <ShieldCheck className="text-brass animate-pulse" size={26} strokeWidth={1.5} />
          <span className="font-display text-2xl text-paper tracking-wider font-semibold">
            DocChat AI
          </span>
        </div>

        <div className="glass-panel rounded-xl p-8 border border-brass/15 shadow-2xl relative">
          <div className="absolute -top-[1px] left-10 right-10 h-[1px] bg-gradient-to-r from-transparent via-brass/45 to-transparent" />
          
          {needsVerify ? (
            <>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass/70 mb-1">
                Verification Portal · OTP Verification
              </p>
              <h1 className="font-display text-2xl text-paper mb-3">
                Verify Your Identity
              </h1>
              <p className="text-xs font-mono text-paper/60 mb-6 leading-relaxed">
                A 6-digit verification code has been dispatched to <span className="text-brass">{email}</span>. Please enter it below to activate your account.
              </p>

              <form onSubmit={handleVerify} className="space-y-5">
                <div>
                  <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                    Verification Code (6 Digits)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-paper/30">
                      <KeyRound size={16} />
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      pattern="\d{6}"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 focus:ring-1 focus:ring-brass/40 outline-none transition-all tracking-[0.25em] font-mono text-center text-lg"
                      placeholder="000000"
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 bg-seal-correction/10 border border-seal-correction/25 rounded-md text-xs text-seal-correction font-mono">
                    {error}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-3 bg-brass text-ink font-semibold text-sm rounded-md hover:bg-brass/90 transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {busy ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Verifying...
                      </>
                    ) : (
                      "Verify OTP"
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNeedsVerify(false)}
                    className="px-4 py-3 border border-brass/25 text-brass font-semibold text-sm rounded-md hover:bg-brass/5 transition-all font-mono"
                  >
                    Back
                  </button>
                </div>
              </form>
            </>
          ) : (
            <>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass/70 mb-1">
                Verification Portal · Open Account
              </p>
              <h1 className="font-display text-2xl text-paper mb-6">
                Open Workspace
              </h1>

              <form onSubmit={submit} className="space-y-5">
                <div>
                  <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                    Full Name
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-paper/30">
                      <User size={16} />
                    </span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 focus:ring-1 focus:ring-brass/40 outline-none transition-all"
                      placeholder="Jane Analyst"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-paper/30">
                      <Mail size={16} />
                    </span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 focus:ring-1 focus:ring-brass/40 outline-none transition-all"
                      placeholder="name@company.com"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">
                    Password (At least 8 chars)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-paper/30">
                      <Lock size={16} />
                    </span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 focus:ring-1 focus:ring-brass/40 outline-none transition-all"
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 bg-seal-correction/10 border border-seal-correction/25 rounded-md text-xs text-seal-correction font-mono">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 bg-brass text-ink font-semibold text-sm rounded-md hover:bg-brass/90 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-lg shadow-brass/5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {busy ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Creating Account...
                    </>
                  ) : (
                    "Open Workspace"
                  )}
                </button>
              </form>
            </>
          )}
        </div>

        <p className="text-center text-sm text-paper/45 mt-6 font-mono">
          Already registered?{" "}
          <Link to="/login" className="text-brass hover:underline hover:text-brass/90 transition-colors">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}