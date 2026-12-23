import React from "react";
import { useState, useEffect, useRef } from "react";
import { User, Lock, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { C } from "../theme";
import { login } from "../utils/api";
import Logo from "../components/Logo";
import StationBadge, { StationContext } from "../components/StationBadge";
import NeonSign from "../components/NeonSign";
import FloorGlow from "../components/FloorGlow";

export default function LoginScreen({ onLogin }) {
  const station = React.useContext(StationContext);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!station.ready || !username || !password || loading) return;
    setLoading(true);
    setError("");
    const result = await login(username, password);
    setLoading(false);
    if (result.ok) {
      onLogin({
        username: result.user.username,
        remainingSeconds: result.user.playtimeSecs,
      });
    } else {
      setError(result.message);
    }
  }

  return (
    <div className="flex h-full w-full" style={{ background: C.bg }}>
      <div className="flex w-full flex-col justify-between px-10 py-8 lg:w-[420px] lg:px-12 lg:py-10">
        <Logo />
        <div className="mt-1 -translate-y-2 text-[10px] font-semibold tracking-[0.15em]" style={{ color: C.lime }}>
          PLAY MORE, PAY LESS
        </div>

        <div className="mt-10">
          <h1 className="text-[26px] font-bold" style={{ color: C.text }}>Welcome Back!</h1>
          <p className="mt-1 text-[14px]" style={{ color: C.sub }}>Please login to start your session</p>

          <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-3.5">
            <div className="flex items-center gap-2.5 rounded-xl px-4 py-3" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
              <User size={17} style={{ color: C.sub }} />
              <input
                ref={inputRef}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                placeholder="Username"
                className="w-full bg-transparent text-[14px] outline-none placeholder:text-current"
                style={{ color: C.text }}
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            <div className="flex items-center gap-2.5 rounded-xl px-4 py-3" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
              <Lock size={17} style={{ color: C.sub }} />
              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                placeholder="Password"
                className="w-full bg-transparent text-[14px] outline-none placeholder:text-current"
                style={{ color: C.text }}
                autoComplete="off"
              />
              <button type="button" onClick={() => setShowPw((v) => !v)} className="shrink-0">
                {showPw ? <EyeOff size={16} style={{ color: C.sub }} /> : <Eye size={16} style={{ color: C.sub }} />}
              </button>
            </div>

            {error && (
              <div className="rounded-lg px-3 py-2.5 text-[12.5px]" style={{ background: "rgba(255,71,87,0.1)", color: "#FFB3BA" }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!station.ready || !username || !password || loading}
              className="mt-1 flex items-center justify-center gap-2 rounded-xl py-3 text-[14px] font-bold transition-opacity disabled:opacity-40"
              style={{ background: C.lime, color: "#0A1400" }}
            >
              {loading ? "LOGGING IN…" : "LOGIN"}
            </button>

            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1" style={{ background: C.border }} />
              <span className="text-[11px]" style={{ color: C.dim }}>or</span>
              <div className="h-px flex-1" style={{ background: C.border }} />
            </div>

            <button
              type="button"
              className="flex items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-semibold"
              style={{ background: "transparent", border: `1px solid ${C.border}`, color: C.text }}
            >
              <ShieldCheck size={16} style={{ color: C.sub }} />
              Staff Login
            </button>
          </form>
        </div>

        <div className="lg:hidden"><StationBadge /></div>
        <div className="text-[11px]" style={{ color: C.dim }}>Need help? Contact staff</div>
      </div>

      <div className="relative hidden flex-1 items-center justify-center overflow-hidden lg:flex" style={{ background: "#05070A" }}>
        <div className="absolute right-6 top-6 z-10">
          <StationBadge />
        </div>
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{ background: "radial-gradient(ellipse 70% 60% at 50% 40%, rgba(166,255,58,0.08), transparent 70%)" }}
        />
        <NeonSign />
        <FloorGlow />
        <div className="absolute bottom-4 right-6 text-[11px]" style={{ color: C.dim }}>Launcher v1.0.0</div>
      </div>
    </div>
  );
}
