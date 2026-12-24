import React, { useCallback, useEffect, useRef, useState } from "react";
import { C, fmtTime, playtimeLevel } from "../theme";
import RemainingTime from "../components/RemainingTime";
import EndSessionDialog from "../components/EndSessionDialog";
import { getActiveSessions, getSessionHistory, endSession } from "../utils/api";
import usePoll from "../utils/usePoll";
import { Panel, Button, Input, PageHeader, ErrorNote } from "../components/ui";

const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const reasons = {
  LOGGED_OUT: "Logged out",
  TIME_EXPIRED: "Time expired",
  ADMIN_ENDED: "Ended by admin",
  SUPERSEDED_BY_NEW_LOGIN: "New login",
};

function SessionTime({ value }) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return "—";
  return (
    <time dateTime={value} className="block py-3 tabular-nums">
      {clock.format(time)}
      <span className="block text-xs text-slate-400">{date.format(time)}</span>
    </time>
  );
}

async function loadActive() {
  const { sessions } = await getActiveSessions();
  return { sessions, receivedAt: Date.now() };
}

export default function SessionsPage({ user }) {
  const [tab, setTab] = useState("active");
  const [search, setSearch] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [filters, setFilters] = useState({ page: 1, search: "" });
  const typing = historySearch.trim() !== filters.search;
  useEffect(() => {
    if (!typing) return;
    const timer = setTimeout(() => setFilters({ page: 1, search: historySearch.trim() }), 250);
    return () => clearTimeout(timer);
  }, [historySearch, typing]);
  const loadHistory = useCallback(async () => ({
    ...await getSessionHistory(filters), filters,
  }), [filters]);
  const [selectedId, setSelectedId] = useState(null);
  const [ending, setEnding] = useState(false);
  const submitting = useRef(false);
  const [notice, setNotice] = useState("");
  const active = usePoll(loadActive, 5000);
  const history = usePoll(loadHistory, 15000);
  const [err, setErr] = useState("");

  const live = tab === "active";
  const canEnd = live && user.role === "ADMIN";
  const view = live ? active : history;
  // Never display a previous page under a different search or page number.
  const data = live ? active.data : !typing && history.data?.filters === filters ? history.data : null;
  const pagination = data?.pagination;
  const sessions = data?.sessions ?? [];
  const query = live ? search.trim().toLowerCase() : "";
  const list = query ? sessions.filter(s =>
    [s.user?.username, s.computer?.name].some(name => name?.toLowerCase().includes(query))
  ) : sessions;
  const low = sessions.filter(s => playtimeLevel(s.remainingSeconds).low).length;
  const selected = selectedId && active.data?.sessions.find(s => s.id === selectedId);

  async function end() {
    if (!canEnd || !selected || submitting.current || active.error) return;
    submitting.current = true;
    setEnding(true);
    setErr("");
    try {
      // A replacement login has a different ID, even at the same station.
      const { session } = await endSession(selected.id);
      if (session?.id !== selected.id || !session.endedAt) throw new Error();
      setNotice(session.endReason === "ADMIN_ENDED"
        ? `Session ended for ${selected.user.username}.`
        : "The selected session had already ended.");
    } catch (e) {
      setErr(e.status === 404 ? "The selected session is no longer available."
        : "Termination unconfirmed. Check the refreshed session list before trying again.");
    } finally {
      setSelectedId(null);
      await Promise.all([active.reload(), history.reload()]);
      submitting.current = false;
      setEnding(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Sessions" sub={live ? "Refreshes every 5 seconds" : "Completed customer sessions"}
        right={<Button disabled={view.pending} onClick={view.reload}>
          {view.pending ? "Refreshing…" : view.error ? "Retry" : "Refresh"}
        </Button>} />
      {live && <ErrorNote msg={err} />}
      {live && notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}
      {canEnd && selectedId && (
        <EndSessionDialog session={selected} receivedAt={active.data?.receivedAt}
          stale={!!active.error} ending={ending} onCancel={() => setSelectedId(null)} onConfirm={end} />
      )}

      <div className="flex gap-2">
        {[["active", "Active"], ["history", "History"]].map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)} className="rounded-full px-4 py-2 text-[13px] font-bold"
            style={{ background: tab === id ? "rgba(139,92,246,.14)" : C.panel, color: tab === id ? C.accent : "#A4ACBD", border: `1px solid ${tab === id ? "rgba(139,92,246,.45)" : C.border}` }}>
            {label}
          </button>
        ))}
      </div>

      <Panel>
        {live ? (
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="min-w-56 flex-1">
              <Input type="search" aria-label="Search customer or computer" placeholder="Search customer or computer"
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            {query && <Button onClick={() => setSearch("")}>Clear</Button>}
            {active.data && <div role="status" className="flex gap-3 text-sm font-bold">
              <span className="text-blue-300">{query ? `${list.length} of ` : ""}{sessions.length} active</span>
              <span className="text-amber-300">{low} low on time</span>
            </div>}
          </div>
        ) : (
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="min-w-56 flex-1">
              <Input type="search" aria-label="Search session history" placeholder="Search customer or computer"
                maxLength={100} value={historySearch} onChange={e => setHistorySearch(e.target.value)} />
            </div>
            {historySearch && <Button onClick={() => setHistorySearch("")}>Clear</Button>}
            {pagination && <span role="status" className="text-sm font-bold text-blue-300">
              {pagination.total} {pagination.total === 1 ? "session" : "sessions"}
            </span>}
          </div>
        )}
        {view.error && <p role="alert" className="mb-3 text-sm text-amber-300">
          {data ? "Refresh failed. Showing the last known sessions." : "Could not load sessions."}
        </p>}
        {!data && !view.error && <p role="status">Loading sessions…</p>}
        {data && !list.length && <p className="py-4 text-sm text-slate-300">
          {query || (!live && filters.search) ? "No sessions match your search." : live ? "No active sessions." : "No completed sessions."}
        </p>}
        {list.length > 0 && <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] table-fixed text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="pb-2">Customer</th>
                <th className="pb-2">Station</th>
                <th className="w-28 pb-2">Started</th>
                {!live && <th className="w-28 pb-2">Ended</th>}
                <th className="w-24 pb-2">{live ? "Elapsed" : "Duration"}</th>
                <th className="w-28 pb-2">{live ? "Remaining" : "End reason"}</th>
                {canEnd && <th className="w-20"><span className="sr-only">Action</span></th>}
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className="border-t border-slate-700">
                  <td className="py-3 pr-3 font-bold">{s.user?.username ?? "—"}</td>
                  <td className="pr-3 text-slate-300">{s.computer?.name ?? "—"}</td>
                  <td><SessionTime value={s.startedAt} /></td>
                  {!live && <td><SessionTime value={s.endedAt} /></td>}
                  <td className="tabular-nums">
                    {fmtTime(((live ? active.data.receivedAt : Date.parse(s.endedAt)) - Date.parse(s.startedAt)) / 1000)}
                  </td>
                  <td className="py-2">{live ? <RemainingTime seconds={s.remainingSeconds} /> : reasons[s.endReason] ?? "Unknown"}</td>
                  {canEnd && <td className="text-right">
                    <Button variant="dangerGhost" disabled={ending || !!active.error} onClick={() => {
                      setErr("");
                      setNotice("");
                      setSelectedId(s.id);
                    }}>
                      End
                    </Button>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
        {pagination && (pagination.totalPages > 1 || filters.page > 1) && (
          <div className="mt-4 flex items-center justify-between gap-2 text-sm">
            <Button disabled={filters.page === 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</Button>
            <span>Page {filters.page} of {pagination.totalPages}</span>
            <Button disabled={filters.page >= pagination.totalPages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</Button>
          </div>
        )}
      </Panel>
    </div>
  );
}
