import React, { useState } from "react";
import { renameCustomer, resetCustomerPassword, setCustomerStatus } from "../utils/api";
import { Button, Input, ErrorNote } from "./ui";
import PlaytimeCorrection from "./PlaytimeCorrection";

export default function CustomerActions({ customer, isAdmin, onUpdated }) {
  const [mode, setMode] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const renaming = mode === "username";
  const changingStatus = mode === "enable" || mode === "disable";
  const enabling = mode === "enable";

  function changeMode(next) {
    setError("");
    setMessage("");
    setMode(next);
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    setError("");
    setSaving(true);
    try {
      if (changingStatus) {
        await setCustomerStatus(customer.id, enabling);
        await onUpdated();
        setMessage(enabling ? "Account enabled." : "Account disabled.");
      } else if (renaming) {
        const name = fields.get("username").trim();
        if (name.length < 3 || name.length > 32) return setError("Use 3 to 32 characters.");
        if (name === customer.username) return setError("Enter a different username.");
        await renameCustomer(customer.id, name);
        await onUpdated();
        setMessage("Username updated.");
      } else {
        const password = fields.get("password");
        if (password.length < 8) return setError("Use at least 8 characters.");
        if (password !== fields.get("confirmation")) return setError("Passwords do not match.");
        await resetCustomerPassword(customer.id, password);
        setMessage("Password reset. The new password applies at the next login.");
      }
      setMode(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!mode) return (
    <div className="flex flex-wrap gap-2">
      {isAdmin && <Button onClick={() => changeMode("username")}>Edit username</Button>}
      <Button onClick={() => changeMode("password")}>Reset password</Button>
      <Button onClick={() => changeMode("correction")}>Correct balance</Button>
      {isAdmin && (
        <Button variant={customer.isActive ? "dangerGhost" : "ghost"}
          onClick={() => changeMode(customer.isActive ? "disable" : "enable")}>
          {customer.isActive ? "Disable account" : "Enable account"}
        </Button>
      )}
      {message && <p role="status" className="w-full text-sm text-emerald-300">{message}</p>}
    </div>
  );

  if (mode === "correction") return (
    <PlaytimeCorrection customer={customer} onCancel={() => changeMode(null)} onSaved={async () => {
      await onUpdated();
      changeMode(null);
      setMessage("Balance correction recorded.");
    }} />
  );

  if (changingStatus) return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-slate-900 p-4 text-sm">
      <p className="break-all font-bold">{enabling ? "Enable" : "Disable"} {customer.username}?</p>
      <p className="text-slate-300">{enabling
        ? "This customer will be able to sign in again."
        : "New logins will be blocked. Any current play session will continue normally."}</p>
      <ErrorNote msg={error} />
      <div className="flex gap-2">
        <Button type="submit" variant={enabling ? "primary" : "danger"} disabled={saving}>
          {saving ? "Saving…" : enabling ? "Confirm enable" : "Confirm disable"}
        </Button>
        <Button type="button" disabled={saving} onClick={() => changeMode(null)}>Cancel</Button>
      </div>
    </form>
  );

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-slate-900 p-4 text-sm">
      <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
        {renaming ? (
          <label>New username
            <Input autoFocus name="username" defaultValue={customer.username} maxLength={32} required />
          </label>
        ) : (
          <>
            <label>New password
              <Input autoFocus name="password" type="password" autoComplete="new-password" required />
            </label>
            <label>Confirm password
              <Input name="confirmation" type="password" autoComplete="new-password" required />
            </label>
          </>
        )}
      </fieldset>
      {!renaming && <p className="text-slate-300">Use at least 8 characters. Active sessions will continue.</p>}
      <ErrorNote msg={error} />
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? "Saving…" : renaming ? "Save username" : "Confirm reset"}
        </Button>
        <Button type="button" disabled={saving} onClick={() => changeMode(null)}>Cancel</Button>
      </div>
    </form>
  );
}
