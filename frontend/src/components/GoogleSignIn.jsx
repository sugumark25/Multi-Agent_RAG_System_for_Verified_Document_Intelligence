import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { AlertCircle, LoaderCircle, RotateCw } from "lucide-react";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
let sdkPromise;
function loadSDK() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => window.google?.accounts?.id ? resolve() : reject(new Error("Google Identity Services is unavailable."));
      script.onerror = () => { script.remove(); reject(new Error("Could not load Google Sign-In.")); };
      document.head.append(script);
    }).catch((error) => { sdkPromise = undefined; throw error; });
  }
  return sdkPromise;
}
export default function GoogleSignIn({ onAuthenticated }) {
  const buttonRef = useRef(null);
  const callbackRef = useRef(onAuthenticated);
  const busyRef = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  useEffect(() => { callbackRef.current = onAuthenticated; }, [onAuthenticated]);
  useEffect(() => {
    let active = true;
    let timer;
    const container = buttonRef.current;
    busyRef.current = false;
    setState("loading");
    setError("");
    if (!CLIENT_ID || CLIENT_ID.startsWith("YOUR_")) {
      setError("Set VITE_GOOGLE_CLIENT_ID in frontend/.env and restart Vite.");
      setState("error"); return;
    }
    async function setup() {
      try {
        await loadSDK();
        if (!active) return;
        const { nonce, expires_in } = await api.auth.challenge();
        if (!active || !container) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          nonce,
          auto_select: false,
          ux_mode: "popup",
          callback: async ({ credential }) => {
            if (!active || busyRef.current) return;
            busyRef.current = true;
            setState("signing");
            try {
              const session = await api.auth.google(credential);
              if (active) callbackRef.current(session);
            } catch (e) {
              if (active) { setError(e.message); setState("error"); container.replaceChildren(); }
            }
          }
        });
        container.replaceChildren();
        const width = Math.min(390, Math.max(200, container.clientWidth || 320));
        window.google.accounts.id.renderButton(container, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", width });
        setState("ready");
        timer = setTimeout(() => {
          if (active && !busyRef.current) {
            container.replaceChildren(); setError("Google sign-in session expired. Try again."); setState("error");
          }
        }, expires_in * 1000);
      } catch (e) {
        if (active) { setError(e.message); setState("error"); }
      }
    }
    setup();
    return () => { active = false; clearTimeout(timer); container?.replaceChildren(); };
  }, [attempt]);

  return <div className="google-auth">
    <div ref={buttonRef} className={state === "signing" ? "google-disabled" : ""} aria-busy={state === "signing"} />
    {["loading", "signing"].includes(state) && <div className="inline-loading"><LoaderCircle size={17} className="spin" /> {state === "loading" ? "Preparing Google Sign-In…" : "Signing you in…"}</div>}
    {error && <div role="alert" className="notice error"><AlertCircle size={17}/><span>{error}</span></div>}
    {state === "error" && <button type="button" className="button secondary full" onClick={() => setAttempt(x => x+1)}><RotateCw size={16}/> Try again</button>}
  </div>;
}
