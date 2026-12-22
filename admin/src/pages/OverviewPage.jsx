import React from "react";
import { C, STATUS, fmtTime } from "../theme";
import { getComputers, getActiveSessions } from "../utils/api";
import usePoll from "../utils/usePoll";
import { Panel, Dot, PageHeader, ErrorNote } from "../components/ui";

// Seconds left in a session, from its expiresAt timestamp.
const left = (s) => Math.max(0, (new Date(s.expiresAt).getTime() - Date.now()) / 1000);

export default function OverviewPage({ onNavigate }) {
  const comps = usePoll(getComputers, 5000);
  const sess = usePoll(getActiveSessions, 5000);

  const computers = comps.data?.computers ?? [];
  const sessions = sess.data?.sessions ?? [];
  const count = (st) => computers.filter((c) => c.status === st).length;
  const online = computers.length - count("OFFLINE");
  const low = sessions.filter((s) => left(s) < 600);

  const kpis = [
    { label: "PCS ONLINE", value: online, unit: `of ${computers.length}`, color: C.lime },
    { label: "ACTIVE SESSIONS", value: sessions.length, unit: "playing", color: C.blue },
    { label: "AVAILABLE", value: count("AVAILABLE"), unit: "free PCs", color: C.lime },
    { label: "RUNNING LOW", value: low.length, unit: "under 10 min", color: C.red },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Overview" sub="Live from the café floor" />
      <ErrorNote msg={comps.error || sess.error} />

      <section className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
        {kpis.map((k) => (
          <Panel key={k.label} className="flex flex-col gap-3">
            <span className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>{k.label}</span>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tabular-nums" style={{ color: k.color }}>{k.value}</span>
              <span className="text-sm font-semibold" style={{ color: C.sub }}>{k.unit}</span>
            </div>
          </Panel>
        ))}
      </section>

      <Panel className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold">Station map</h2>
          <button onClick={() => onNavigate("computers")} className="text-[12.5px] font-bold" style={{ color: C.lime }}>Manage →</button>
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
          {computers.map((c) => {
            const st = STATUS[c.status] ?? STATUS.OFFLINE;
            return (
              <div key={c.id} className="flex flex-col gap-1.5 rounded-xl p-3" style={{ background: C.panelAlt, border: `1px solid ${C.border}` }}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">{c.name}</span>
                  <Dot color={st.color} />
                </div>
                <span className="text-xs font-bold" style={{ color: st.color }}>{st.label}</span>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="text-base font-extrabold">Playing now</h2>
        {sessions.length === 0 && <p className="text-sm" style={{ color: C.sub }}>Nobody is playing right now.</p>}
        {sessions.map((s) => (
          <div key={s.id} className="flex items-center gap-4 py-2.5" style={{ borderTop: `1px solid ${C.border}` }}>
            <span className="flex-1 text-sm font-bold">{s.user?.username ?? "—"}</span>
            <span className="w-24 text-[13.5px]" style={{ color: "#C9CFDB" }}>{s.computer?.name ?? "—"}</span>
            <span className="w-24 text-right text-[13.5px] font-extrabold tabular-nums" style={{ color: left(s) < 600 ? C.red : C.text }}>
              {fmtTime(left(s))}
            </span>
          </div>
        ))}
      </Panel>
    </div>
  );
}
