import React, { useState } from "react";
import { C, fmtTime } from "../theme";
import { getActiveSessions, getSessionHistory, endSession } from "../utils/api";
import usePoll from "../utils/usePoll";
import { Panel, Button, PageHeader, ErrorNote } from "../components/ui";

const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const left = (s) => Math.max(0, (new Date(s.expiresAt).getTime() - Date.now()) / 1000);

export default function SessionsPage({ user }) {
  const [tab, setTab] = useState("active");
  const active = usePoll(getActiveSessions, 5000);
  const history = usePoll(getSessionHistory, 15000);
  const [err, setErr] = useState("");

  const list = (tab === "active" ? active.data : history.data)?.sessions ?? [];

  async function end(id) {
    setErr("");
    try { await endSession(id); await active.reload(); await history.reload(); } catch (e) { setErr(e.message); }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Sessions" sub="Live sessions and past history" />
      <ErrorNote msg={active.error || history.error || err} />

      <div className="flex gap-2">
        {[["active", "Active"], ["history", "History"]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className="rounded-full px-4 py-2 text-[13px] font-bold"
            style={{ background: tab === id ? "rgba(139,92,246,.14)" : C.panel, color: tab === id ? C.accent : "#A4ACBD", border: `1px solid ${tab === id ? "rgba(139,92,246,.45)" : C.border}` }}>
            {label}
          </button>
        ))}
      </div>

      <Panel>
        <div className="grid gap-3 pb-2 text-[11px] font-bold tracking-[0.1em]" style={{ gridTemplateColumns: "1.5fr 1fr 1fr 1.2fr 1fr", color: C.sub }}>
          <span>CUSTOMER</span><span>STATION</span><span>STARTED</span><span>{tab === "active" ? "REMAINING" : "ENDED BY"}</span><span />
        </div>
        {list.length === 0 && <p className="py-4 text-sm" style={{ color: C.sub }}>Nothing to show.</p>}
        {list.map((s) => (
          <div key={s.id} className="grid items-center gap-3 py-3" style={{ gridTemplateColumns: "1.5fr 1fr 1fr 1.2fr 1fr", borderTop: `1px solid ${C.border}` }}>
            <span className="text-sm font-bold">{s.user?.username ?? "—"}</span>
            <span className="text-[13.5px]" style={{ color: "#C9CFDB" }}>{s.computer?.name ?? "—"}</span>
            <span className="text-[13.5px] tabular-nums" style={{ color: C.sub }}>{clock(s.startedAt)}</span>
            {tab === "active" ? (
              <span className="text-[13.5px] font-extrabold tabular-nums" style={{ color: left(s) < 600 ? C.red : C.text }}>{fmtTime(left(s))}</span>
            ) : (
              <span className="text-[12.5px] font-bold" style={{ color: s.endReason === "TIME_EXPIRED" ? C.amber : C.sub }}>{s.endReason ?? "—"}</span>
            )}
            <div className="text-right">
              {tab === "active" && user.role === "ADMIN" && <Button variant="dangerGhost" onClick={() => end(s.id)}>End</Button>}
            </div>
          </div>
        ))}
      </Panel>
    </div>
  );
}
