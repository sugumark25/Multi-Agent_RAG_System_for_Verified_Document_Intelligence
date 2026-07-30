import React, { createContext, useState, useEffect, ReactNode } from "react";
import { login as loginApi, register as registerApi, getMe } from "../lib/api";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "user" | "admin";
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<any>;
  signOut: () => void;
  completeVerification: (res: { access_token: string; user: User }) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Check if user is logged in on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem("docchat_token");
        if (token) {
          const userData = await getMe();
          setUser(userData.user || userData);
        }
      } catch (err) {
        console.error("Auth check failed:", err);
        localStorage.removeItem("docchat_token");
        localStorage.removeItem("docchat_user");
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      setError(null);
      const res = await loginApi(email, password);
      localStorage.setItem("docchat_token", res.access_token);
      localStorage.setItem("docchat_user", JSON.stringify(res.user));
      setUser(res.user);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Login failed";
      setError(errorMsg);
      throw err;
    }
  };

  const register = async (email: string, password: string, fullName: string) => {
    try {
      setError(null);
      const res = await registerApi(email, password, fullName);
      if (res.user && !res.user.is_verified) {
        return res;
      }
      localStorage.setItem("docchat_token", res.access_token);
      localStorage.setItem("docchat_user", JSON.stringify(res.user));
      setUser(res.user);
      return res;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Registration failed";
      setError(errorMsg);
      throw err;
    }
  };

  const signOut = () => {
    localStorage.removeItem("docchat_token");
    localStorage.removeItem("docchat_user");
    setUser(null);
  };

  const completeVerification = (res: { access_token: string; user: User }) => {
    localStorage.setItem("docchat_token", res.access_token);
    localStorage.setItem("docchat_user", JSON.stringify(res.user));
    setUser(res.user);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, register, signOut, completeVerification }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}