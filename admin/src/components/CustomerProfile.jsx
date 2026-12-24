import React, { useCallback, useEffect, useRef, useState } from "react";
import { getCustomer, getPlaytimeHistory } from "../utils/api";
import usePoll from "../utils/usePoll";
import { X } from "lucide-react";
import { C, fmtTime } from "../theme";
import { Button } from "./ui";
import CustomerActions from "./CustomerActions";

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const dateLabel = value => dateTime.format(new Date(value));
const reasons = {
  LOGGED_OUT: "Logged out",
  TIME_EXPIRED: "Time expired",
  ADMIN_ENDED: "Ended by admin",
  SUPERSEDED_BY_NEW_LOGIN: "New login",
};
const types = { CHARGE: "Playtime added", CONSUMPTION: "Played", ADMIN_ADJUSTMENT: "Correction" };

function History({ title, empty, children }) {
  return (
    <section className="min-w-0 rounded-xl bg-slate-900 p-4">
      <h3 className="mb-2 font-bold">{title}</h3>
      {children.length ? <ul className="divide-y divide-slate-700">{children}</ul>
        : <p className="text-sm text-slate-400">{empty}</p>}
    </section>
  );
}

function TransactionHistory({ customer, page, onPage }) {
  const load = useCallback(() => getPlaytimeHistory(customer.id, page), [customer.id, page]);
  const { data, error, pending, reload } = usePoll(load);
  const pagination = data?.pagination;
  return (
    <section className="space-y-3">
      <h2 className="break-all text-xl font-bold">Playtime history · {customer.username}</h2>
      <div className="flex items-center justify-between gap-2">
        <Button disabled={page === 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span className="text-sm text-slate-300" role="status">
          {pagination && (pagination.total ? `Page ${page} of ${pagination.totalPages} · ${pagination.total} entries` : "No transactions yet.")}
          {!data && !error && "Loading history…"}
        </span>
        <Button disabled={!pagination || page >= pagination.totalPages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
      {error && <div role="alert" className="flex items-center justify-between text-sm text-amber-300">
        {data ? "Refresh failed. Showing the last loaded entries." : "Could not load history."}
        <Button disabled={pending} onClick={reload}>Retry</Button>
      </div>}
      {data?.transactions.length > 0 && (
        <div className="max-h-[48vh] overflow-y-auto rounded-xl bg-slate-900">
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 bg-slate-700 text-xs text-slate-200">
              <tr>
                <th className="w-1/4 p-3">Date and time</th>
                <th className="w-1/4 p-3">Activity</th>
                <th className="p-3">Operator and reason</th>
                <th className="w-28 p-3 text-right">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {data.transactions.map(entry => (
                <tr key={entry.id}>
                  <td className="p-3 text-slate-300">{dateLabel(entry.createdAt)}</td>
                  <td className="p-3">{types[entry.type] ?? "Adjustment"}</td>
                  <td className="break-words p-3">
                    {entry.type === "CONSUMPTION" ? "System" : entry.processedBy?.username ?? "Unknown operator"}
                    {entry.type === "ADMIN_ADJUSTMENT" && (
                      <p className="mt-1 text-xs text-slate-400">{entry.reason ?? "No reason recorded"}</p>
                    )}
                  </td>
                  <td className="p-3 text-right font-bold tabular-nums" style={{ color: entry.amountSeconds < 0 ? C.red : C.green }}>
                    {entry.amountSeconds < 0 ? "−" : "+"}{fmtTime(Math.abs(entry.amountSeconds))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ProfileDetails({ customer, children }) {
  const { currentSession, sessions, transactions } = customer;
  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="break-all text-2xl font-bold">{customer.username}</h2>
          <span className="text-sm font-semibold" style={{ color: customer.isActive ? C.green : C.red }}>
            {customer.isActive ? "Active account" : "Disabled account"}
          </span>
        </div>
        <p className="mt-1 select-all break-all font-mono text-xs text-slate-400">{customer.id}</p>
      </div>
      {children}
      <dl className="grid grid-cols-3 gap-4 text-sm">
        <div>
          <dt className="text-slate-400">Remaining playtime</dt>
          <dd className="text-xl font-bold tabular-nums text-violet-300">{fmtTime(customer.remainingSeconds)}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Current station</dt>
          <dd className="break-words font-semibold">
            {currentSession ? currentSession.computer?.name ?? "Station unavailable" : "Not playing"}
          </dd>
          {currentSession && <dd className="text-xs text-slate-300">Since {dateLabel(currentSession.startedAt)}</dd>}
        </div>
        <div>
          <dt className="text-slate-400">Registered</dt>
          <dd>{dateLabel(customer.createdAt)}</dd>
        </div>
      </dl>
      <div className="grid grid-cols-2 gap-3">
        <History title="Recent sessions" empty="No completed sessions yet.">
          {sessions.map(s => (
            <li key={s.id} className="py-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="break-all font-semibold">{s.computer?.name ?? "Station unavailable"}</span>
                <span className="tabular-nums">{fmtTime((Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 1000)}</span>
              </div>
              <p className="text-xs text-slate-400">{dateLabel(s.startedAt)} · {reasons[s.endReason] ?? "Ended"}</p>
            </li>
          ))}
        </History>
        <History title="Recent playtime" empty="No playtime transactions yet.">
          {transactions.map(entry => (
            <li key={entry.id} className="py-3 text-sm">
              <div className="flex justify-between gap-2">
                <span>{types[entry.type] ?? "Adjustment"}</span>
                <span className="font-bold tabular-nums" style={{ color: entry.amountSeconds < 0 ? C.red : C.green }}>
                  {entry.amountSeconds < 0 ? "−" : "+"}{fmtTime(Math.abs(entry.amountSeconds))}
                </span>
              </div>
              <p className="text-xs text-slate-400">{dateLabel(entry.createdAt)}</p>
              {entry.type === "ADMIN_ADJUSTMENT" && (
                <p className="mt-1 break-words text-xs text-slate-300">
                  {entry.processedBy?.username ?? "Staff"} · {entry.reason ?? "No reason recorded"}
                </p>
              )}
            </li>
          ))}
        </History>
      </div>
    </div>
  );
}

export default function CustomerProfile({ customerId, isAdmin, onUpdated, onClose }) {
  const [historyPage, setHistoryPage] = useState(null);
  const load = useCallback(() => getCustomer(customerId), [customerId]);
  const { data: customer, error, pending, reload } = usePoll(load);
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.scrollTop = 0;
  }, [historyPage]);
  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} onClose={onClose} aria-label="Customer profile"
      className="m-auto max-h-[90vh] w-[90vw] max-w-3xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-800 p-6 text-slate-100 backdrop:bg-black/70">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-widest text-violet-300">Customer profile</span>
        <button aria-label="Close profile" onClick={() => dialog.current.close()} className="rounded-lg p-2 hover:bg-slate-700"><X size={18} /></button>
      </div>
      {error ? (
        <div role="alert" className="flex items-center justify-between gap-2 text-sm text-amber-300">
          {error}<Button disabled={pending} onClick={reload}>Retry</Button>
        </div>
      ) : customer && historyPage ? (
        <>
          <Button className="mb-4" onClick={() => setHistoryPage(null)}>Back to profile</Button>
          <TransactionHistory key={historyPage} customer={customer} page={historyPage} onPage={setHistoryPage} />
        </>
      ) : customer ? (
        <ProfileDetails customer={customer}>
          <Button onClick={() => setHistoryPage(1)}>View full history</Button>
          <CustomerActions customer={customer} isAdmin={isAdmin}
            onUpdated={() => Promise.all([reload(), onUpdated()])} />
        </ProfileDetails>
      ) : <p role="status">Loading profile…</p>}
    </dialog>
  );
}
