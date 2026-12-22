import React, { useState } from "react";
import { C } from "./theme";
import * as api from "./utils/api";
import Sidebar from "./components/Sidebar";
import LoginPage from "./pages/LoginPage";
import OverviewPage from "./pages/OverviewPage";
import ComputersPage from "./pages/ComputersPage";
import CustomersPage from "./pages/CustomersPage";
import SessionsPage from "./pages/SessionsPage";

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("overview");

  async function login(username, password) {
    const data = await api.login(username, password);
    if (data.user.role === "USER") throw new Error("This app is for staff only");
    api.setToken(data.accessToken);
    setUser(data.user);
  }

  async function logout() {
    try { await api.logout(); } catch { /* token may already be expired */ }
    api.setToken(null);
    setUser(null);
  }

  if (!user) return <LoginPage onLogin={login} />;

  const Page = { overview: OverviewPage, computers: ComputersPage, customers: CustomersPage, sessions: SessionsPage }[page];

  return (
    <div className="flex h-full" style={{ background: C.bg, color: C.text }}>
      <Sidebar page={page} onNavigate={setPage} user={user} onLogout={logout} />
      <main className="flex-1 overflow-y-auto px-8 py-7">
        <Page user={user} onNavigate={setPage} />
      </main>
    </div>
  );
}
