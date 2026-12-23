import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button, Input, Panel } from "./ui";

export default function CustomerRegistration({ disabled, onCreate }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const name = username.trim();
  const validName = name.length >= 3 && name.length <= 32;
  const validPassword = password.length >= 8;
  const matches = password === confirmation;
  const busy = disabled || submitting;
  const canSubmit = !busy && validName && validPassword && matches;

  async function submit(event) {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setVisible(false);
    setError("");
    try {
      await onCreate(name, password);
      setUsername("");
      setPassword("");
      setConfirmation("");
    } catch (err) {
      setError(err.status === 409
        ? "That username is already taken. Choose another or search for the existing customer."
        : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Panel>
      <form className="flex flex-col gap-3 text-sm" onSubmit={submit} onChange={() => setError("")}>
        <h2 className="text-base font-extrabold">New customer</h2>
        <label className="flex flex-col gap-1">
          Username
          <Input autoComplete="off" disabled={busy} value={username}
            aria-invalid={!!username && !validName} onChange={e => setUsername(e.target.value)} />
          <span className={username && !validName ? "text-rose-300" : "text-slate-400"}>
            Use 3–32 characters. Outer spaces are removed.
          </span>
        </label>
        <div className="flex items-center justify-between">
          <label htmlFor="customer-password">Password</label>
          <button type="button" disabled={busy} onClick={() => setVisible(!visible)}
            className="flex items-center gap-1 text-xs text-violet-300">
            {visible ? <EyeOff size={15} /> : <Eye size={15} />}
            {visible ? "Hide passwords" : "Show passwords"}
          </button>
        </div>
        <Input id="customer-password" type={visible ? "text" : "password"} autoComplete="new-password"
          disabled={busy} value={password} aria-describedby="password-help"
          aria-invalid={!!password && !validPassword} onChange={e => setPassword(e.target.value)} />
        <span id="password-help" className={password && !validPassword ? "text-rose-300" : "text-slate-400"}>
          At least 8 characters.
        </span>
        <label className="flex flex-col gap-1">
          Confirm password
          <Input type={visible ? "text" : "password"} autoComplete="new-password"
            disabled={busy} value={confirmation} aria-invalid={!!confirmation && !matches}
            onChange={e => setConfirmation(e.target.value)} />
        </label>
        {confirmation && !matches && <p role="alert" className="text-rose-300">Passwords do not match.</p>}
        {error && <p role="alert" className="text-rose-300">{error}</p>}
        <Button type="submit" disabled={!canSubmit}>{submitting ? "Creating…" : "Create account"}</Button>
      </form>
    </Panel>
  );
}
