import React, { useRef, useState } from "react";
import { fmtTime } from "../theme";
import { chargeMinutes } from "../utils/charge";
import { Button, Input } from "./ui";

const packages = [15, 30, 45, 60, 120, 180, 300, "Custom"];

export default function PlaytimeCharge({ customer, disabled, onCharge }) {
  const [choice, setChoice] = useState(180);
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const dialog = useRef(null);
  const submitting = useRef(false);
  const custom = choice === "Custom";
  const total = custom ? chargeMinutes(hours, minutes) : choice;
  const valid = total !== null && Number.isFinite(customer.remainingSeconds);

  async function confirm() {
    if (!valid || disabled || submitting.current || !dialog.current.open) return;
    submitting.current = true;
    dialog.current.close();
    try {
      await onCharge(total);
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
      <fieldset disabled={disabled} className="min-w-0 space-y-3">
        <legend className="sr-only">Playtime duration</legend>
        <div className="grid grid-cols-4 gap-2">
          {packages.map(value => (
            <button key={value} type="button" aria-pressed={choice === value} onClick={() => setChoice(value)}
              className="rounded-lg bg-slate-900 py-3 text-xs font-bold hover:bg-slate-700 aria-pressed:bg-violet-400 aria-pressed:text-slate-950">
              {value === "Custom" ? value : value < 60 ? `${value} min` : `${value / 60} h`}
            </button>
          ))}
        </div>
        {custom && (
          <div className="grid grid-cols-2 gap-2 text-sm">
            <label>Hours<Input inputMode="numeric" placeholder="0" value={hours} onChange={e => setHours(e.target.value)} /></label>
            <label>Minutes<Input inputMode="numeric" placeholder="0" value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
            <p className={`col-span-2 text-xs ${!total && (hours || minutes) ? "text-amber-300" : "text-slate-400"}`}>
              Enter 1 minute to 24 hours. Use 0–59 for minutes.
            </p>
          </div>
        )}
        <Button variant="primary" className="w-full" disabled={!valid} onClick={() => dialog.current.showModal()}>
          Review charge
        </Button>
      </fieldset>
      <dialog ref={dialog} aria-label="Confirm playtime charge"
        className="m-auto w-96 max-w-[92vw] space-y-4 rounded-2xl border border-slate-700 bg-slate-800 p-6 text-slate-100 backdrop:bg-black/70">
        <h2 className="break-all text-xl font-bold">Add playtime to {customer.username}?</h2>
        <dl className="grid grid-cols-[1fr_auto] gap-2 text-sm tabular-nums">
          <dt>Current balance</dt><dd>{fmtTime(customer.remainingSeconds)}</dd>
          <dt>Adding</dt><dd className="text-blue-300">+{fmtTime(total * 60)}</dd>
          <dt>Estimated balance</dt><dd className="font-bold text-violet-300">{fmtTime(customer.remainingSeconds + total * 60)}</dd>
        </dl>
        <div className="flex justify-end gap-2">
          <Button onClick={() => dialog.current.close()}>Cancel</Button>
          <Button variant="primary" disabled={!valid || disabled} onClick={confirm}>Confirm charge</Button>
        </div>
      </dialog>
    </>
  );
}
