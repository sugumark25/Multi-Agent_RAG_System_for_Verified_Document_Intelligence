import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, TOKEN_KEY } from "../api/client";

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const logout = useCallback(() => {
    generation.current++;
    sessionStorage.removeItem(TOKEN_KEY);
    setUser(null); setError(""); setLoading(false);
    window.google?.accounts?.id?.disableAutoSelect();
  }, []);
  const restore = useCallback(async () => {
    const version = ++generation.current;
    if (!sessionStorage.getItem(TOKEN_KEY)) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const profile = await api.auth.me();
      if (version === generation.current) setUser(profile);
    } catch (e) {
      if (version === generation.current) {
        if (e.status === 401 || e.status === 403) logout();
        else setError(e.message);
      }
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [logout]);
  useEffect(() => {
    const unauthorized = () => logout();
    window.addEventListener("docchat:unauthorized", unauthorized);
    restore();
    return () => { generation.current++; window.removeEventListener("docchat:unauthorized", unauthorized); };
  }, [restore, logout]);

  const login = useCallback((session) => {
    if (!session?.access_token || !session.user?.id) throw new Error("Invalid login response.");
    generation.current++;
    sessionStorage.setItem(TOKEN_KEY, session.access_token);
    setUser(session.user); setLoading(false); setError("");
  }, []);

  return <AuthContext.Provider value={{ user, loading, error, login, logout, restore }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
