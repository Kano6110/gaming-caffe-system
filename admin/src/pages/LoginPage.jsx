import React, { useState } from "react";
import { C } from "../theme";
import { Button, Input, ErrorNote } from "../components/ui";

export default function LoginPage({ onLogin, onPreview, expired }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(expired ? "Your session has ended. Please sign in again." : "");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onLogin(username, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full items-center justify-center" style={{ background: C.bg }}>
      <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4 rounded-2xl p-8" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
        <div>
          <div className="text-xs font-bold tracking-[0.18em]" style={{ color: C.accent }}>ADMIN</div>
          <h1 className="text-2xl font-extrabold">Sign in</h1>
        </div>
        <Input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div role="alert" hidden={!error}><ErrorNote msg={error} /></div>
        <Button variant="primary" disabled={busy || !username || !password}>{busy ? "Signing in…" : "Sign in"}</Button>
        {onPreview && (
          <button type="button" disabled={busy} onClick={onPreview} className="text-sm text-violet-300 hover:text-violet-200">
            Open demo overview
          </button>
        )}
      </form>
    </div>
  );
}
