import React from "react";
import { useState, useEffect } from "react";
import GlobalStyle from "./components/GlobalStyle";
import { StationContext } from "./components/StationBadge";
import { logout } from "./utils/api";
import LoginScreen from "./screens/LoginScreen";
import HomeScreen from "./screens/HomeScreen";
import GamesScreen from "./screens/GamesScreen";
import SessionExpiredScreen from "./screens/SessionExpiredScreen";

// TODO: swap this useState-based screen switch for React Router once you
// add more screens (Profile, Settings) — this simple version is fine for
// four screens but won't scale much further without real routes.
export default function App() {
  const [screen, setScreen] = useState("login");
  const [session, setSession] = useState(null);
  const [station, setStation] = useState({ name: "Station", status: "Connecting", ready: false });

  useEffect(() => {
    if (!window.station) {
      setStation({ name: "Station", status: "Open in Electron", ready: false });
      return;
    }
    const unsubscribe = window.station.subscribe(setStation);
    window.station.state().then(setStation);
    return unsubscribe;
  }, []);

  // Live countdown — in production this should read from your real
  // GET /sessions/:id/remaining endpoint periodically (e.g. every few
  // seconds) rather than a purely client-side decrement, since the server
  // is the source of truth for playtime and a local timer alone can't see
  // a mid-session recharge or an admin force-ending the session remotely.
  useEffect(() => {
    if (screen !== "home" || !session) return;
    const t = setInterval(() => {
      setSession((s) => {
        if (!s) return s;
        const next = s.remainingSeconds - 1;
        if (next <= 0) {
          setScreen("expired");
          return { ...s, remainingSeconds: 0 };
        }
        return { ...s, remainingSeconds: next };
      });
    }, 1000);
    return () => clearInterval(t);
  }, [screen, session]);

  function handleLogin({ username, remainingSeconds }) {
    const now = new Date();
    const ends = new Date(now.getTime() + remainingSeconds * 1000);
    setSession({
      username,
      remainingSeconds,
      totalSeconds: remainingSeconds,
      startedLabel: now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      endsLabel: ends.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
    });
    setScreen("home");
  }

  function handleLogout() {
    void logout();
    setSession(null);
    setScreen("login");
  }

  function handleNavigate(id) {
    if (id === "home" || id === "games") setScreen(id);
    // profile / settings screens not built yet
  }

  return (
    <div className="h-screen w-full font-sans" style={{ colorScheme: "dark" }}>
      <StationContext.Provider value={station}>
      <GlobalStyle />
      {screen === "login" && <LoginScreen onLogin={handleLogin} />}
      {screen === "home" && session && <HomeScreen session={session} onNavigate={handleNavigate} onLogout={handleLogout} />}
      {screen === "games" && <GamesScreen onNavigate={handleNavigate} />}
      {screen === "expired" && <SessionExpiredScreen onReturnToLogin={handleLogout} />}
      </StationContext.Provider>
    </div>
  );
}
