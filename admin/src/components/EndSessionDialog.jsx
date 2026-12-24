import React, { useEffect, useRef } from "react";
import { fmtTime } from "../theme";
import { Button } from "./ui";

export default function EndSessionDialog({ session, receivedAt, stale, ending, onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="end-session-title"
      onCancel={event => {
        event.preventDefault();
        if (!ending) onCancel();
      }}
      className="m-auto w-[28rem] max-w-[92vw] space-y-5 rounded-2xl border border-slate-700 bg-slate-800 p-6 text-slate-100 backdrop:bg-black/70">
      <h2 id="end-session-title" className="text-xl font-bold">End customer session?</h2>
      {session ? (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 rounded-xl bg-slate-900 p-4 text-sm">
            <dt className="text-slate-400">Customer</dt>
            <dd className="break-all text-right font-bold">{session.user.username}</dd>
            <dt className="text-slate-400">Computer</dt>
            <dd className="break-all text-right">{session.computer?.name ?? "Station unavailable"}</dd>
            <dt className="text-slate-400">Elapsed time</dt>
            <dd className="text-right tabular-nums">{fmtTime((receivedAt - Date.parse(session.startedAt)) / 1000)}</dd>
            <dt className="text-slate-400">Remaining playtime</dt>
            <dd className="text-right font-bold tabular-nums text-violet-300">{fmtTime(session.remainingSeconds)}</dd>
          </dl>
          {stale ? <p role="alert" className="text-sm text-amber-300">Waiting for a successful refresh before you can end this session.</p>
            : <p className="text-sm text-slate-300">This ends play immediately. Unused playtime stays on the customer’s account.</p>}
        </>
      ) : <p role="status">The selected session is no longer active.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button disabled={ending} onClick={onCancel}>Cancel</Button>
        <Button variant="danger" disabled={!session || stale || ending} onClick={onConfirm}>
          {ending ? "Ending…" : "Confirm termination"}
        </Button>
      </div>
    </dialog>
  );
}
