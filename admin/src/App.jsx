import React, { useState } from "react";
import * as api from "./utils/api";
import DashboardLayout from "./components/DashboardLayout";
import LoginPage from "./pages/LoginPage";
import OverviewPage, { Overview } from "./pages/OverviewPage";
import ComputersPage from "./pages/ComputersPage";
import CustomersPage from "./pages/CustomersPage";
import SessionsPage from "./pages/SessionsPage";

// The staff app must still start when the optional sample file is removed.
const loadDemo = import.meta.env.DEV
  ? import.meta.glob("./demoOverview.js", { import: "demoOverview" })["./demoOverview.js"]
  : undefined;

const PAGES = {
  overview: OverviewPage,
  computers: ComputersPage,
  customers: CustomersPage,
  sessions: SessionsPage,
};

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("overview");
  const [preview, setPreview] = useState(null);
  const [expired, setExpired] = useState(false);

  function signOut(sessionExpired) {
    api.setToken(null);
    setUser(null);
    setPage("overview");
    setPreview(null);
    setExpired(sessionExpired);
  }

  async function login(username, password) {
    const data = await api.login(username, password);
    if (data.user.role === "USER") throw new Error("This app is for staff only");
    api.setToken(data.accessToken, () => signOut(true));
    setExpired(false);
    setUser(data.user);
  }

  function logout() {
    // Send the authenticated request before clearing local state.
    api.logout().catch(() => { /* Local sign-out still works offline. */ });
    signOut(false);
  }

  if (!user && preview) {
    return (
      <DashboardLayout page="overview" onExit={() => setPreview(null)}>
        <Overview {...preview} />
      </DashboardLayout>
    );
  }

  if (!user) {
    const openPreview = loadDemo ? async () => setPreview(await loadDemo()) : undefined;
    return <LoginPage onLogin={login} onPreview={openPreview} expired={expired} />;
  }

  const Page = PAGES[page];

  return (
    <DashboardLayout page={page} onNavigate={setPage} user={user} onLogout={logout}>
      <Page user={user} onNavigate={setPage} />
    </DashboardLayout>
  );
}
