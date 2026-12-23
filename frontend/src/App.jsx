import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { Loading } from "./components/UI";
import AppShell from "./layouts/AppShell";
import Login from "./pages/Login";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Documents = lazy(() => import("./pages/Documents"));
const Chat = lazy(() => import("./pages/Chat"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Host = lazy(() => import("./pages/Host"));

function Protected(){
  const {user,loading}=useAuth();
  if(loading)return <div className="auth-screen"><Loading label="Restoring session…"/></div>;
  return user?<Outlet/>:<Navigate to="/login" replace/>;
}
function HostOnly(){return useAuth().user?.role==="host"?<Outlet/>:<Navigate to="/" replace/>}
export default function App(){return <BrowserRouter><AuthProvider><Suspense fallback={<div className="auth-screen"><Loading label="Loading workspace…"/></div>}><Routes>
  <Route path="/login" element={<Login/>}/>
  <Route element={<Protected/>}><Route element={<AppShell/>}>
    <Route index element={<Dashboard/>}/><Route path="chat/:chatId?" element={<Chat/>}/><Route path="documents" element={<Documents/>}/><Route path="analytics" element={<Analytics/>}/><Route path="tasks" element={<Tasks/>}/>
    <Route element={<HostOnly/>}><Route path="host" element={<Host/>}/></Route>
  </Route></Route><Route path="*" element={<Navigate to="/" replace/>}/>
</Routes></Suspense></AuthProvider></BrowserRouter>}
