import React, { useState } from "react";
import { correctPlaytime } from "../utils/api";
import { fmtTime } from "../theme";
import { Button, ErrorNote, Input } from "./ui";

export default function PlaytimeCorrection({ customer, onCancel, onSaved }) {
  const [remove, setRemove] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const minutes = Number(amount) * (remove ? -1 : 1);
  const valid = /^\d{1,4}$/.test(amount) && Number(amount) > 0 && Number(amount) <= 1440;
  const projected = customer.remainingSeconds + minutes * 60;
  const ready = valid && projected >= 0 && reason.trim().length > 0;

  async function submit(event) {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError("");
    try {
      await correctPlaytime(customer.id, minutes, reason.trim());
      await onSaved();
    } catch (err) {
      setError(err.status && err.status < 500 ? err.message
        : "Correction unconfirmed. Check recent playtime before trying again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-slate-900 p-4 text-sm">
      <h3 className="break-all font-bold">Correct playtime for {customer.username}</h3>
      <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
        <label>Action
          <select className="block w-full rounded-lg bg-slate-800 p-2.5" value={remove ? "remove" : "add"}
            onChange={e => setRemove(e.target.value === "remove")}>
            <option value="add">Add time</option>
            <option value="remove">Remove time</option>
          </select>
        </label>
        <label>Minutes (1–1440)
          <Input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} required />
        </label>
        <label className="sm:col-span-2">Reason (required)
          <Input maxLength={250} value={reason} onChange={e => setReason(e.target.value)} required />
        </label>
      </fieldset>
      {valid && projected >= 0 && (
        <p className="tabular-nums text-violet-300">
          {fmtTime(customer.remainingSeconds)} {remove ? "−" : "+"} {fmtTime(Number(amount) * 60)}
          {" = "}{fmtTime(projected)} estimated
          {projected === 0 && customer.currentSession && " · This ends the current session."}
        </p>
      )}
      {amount && !valid && <ErrorNote msg="Enter 1 to 1440 whole minutes." />}
      {valid && projected < 0 && <ErrorNote msg="Cannot remove more than the remaining balance." />}
      <ErrorNote msg={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant={remove ? "danger" : "primary"} disabled={saving || !ready}>
          {saving ? "Saving…" : remove ? "Confirm removal" : "Confirm addition"}
        </Button>
        <Button type="button" disabled={saving} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
