import React from "react";
import { C, STATUS, fmtTime } from "../theme";
import { getComputers, getActiveSessions } from "../utils/api";
import usePoll from "../utils/usePoll";
import OverviewHeader from "../components/OverviewHeader";
import { Monitor, Users, MonitorCheck, Timer } from "lucide-react";
import { Panel, Dot, ErrorNote } from "../components/ui";

// Demo sessions use a fixed snapshot. Live sessions use the server expiry.
const left = (s) => s.expiresAt == null
  ? s.remainingSeconds
  : Math.max(0, (new Date(s.expiresAt).getTime() - Date.now()) / 1000);

export default function OverviewPage({ onNavigate, user }) {
  const comps = usePoll(getComputers, 5000);
  const sess = usePoll(getActiveSessions, 5000);

  return <Overview username={user.username} computers={comps.data?.computers ?? []} sessions={sess.data?.sessions ?? []}
    error={comps.error || sess.error} onNavigate={onNavigate} />;
}

export function Overview({ username, computers, sessions, error, onNavigate }) {
  const count = (st) => computers.filter((c) => c.status === st).length;
  const online = computers.length - count("OFFLINE");
  const low = sessions.filter((s) => left(s) < 600);

  const kpis = [
    { icon: Monitor, label: "PCS ONLINE", value: online, unit: `of ${computers.length}`, color: C.accent },
    { icon: Users, label: "ACTIVE SESSIONS", value: sessions.length, unit: "playing", color: C.blue },
    { icon: MonitorCheck, label: "AVAILABLE", value: count("AVAILABLE"), unit: "free PCs", color: C.green },
    { icon: Timer, label: "RUNNING LOW", value: low.length, unit: "under 10 min", color: C.red },
  ];

  return (
    <div className="flex flex-col gap-6">
      <OverviewHeader username={username} />
      <ErrorNote msg={error} />

      <section className="grid grid-cols-2 gap-4 min-[1100px]:grid-cols-4">
        {kpis.map((k) => (
          <Panel key={k.label} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>{k.label}</span>
              <span className="rounded-lg p-2" style={{ background: k.color + "20", color: k.color }}>
                <k.icon size={18} />
              </span>
            </div>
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
          {onNavigate && <button onClick={() => onNavigate("computers")} className="text-[12.5px] font-bold" style={{ color: C.accent }}>Manage →</button>}
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))" }}>
          {computers.map((c) => {
            const st = STATUS[c.status] ?? STATUS.OFFLINE;
            return (
              <div key={c.id} className="flex flex-col gap-1.5 rounded-xl p-3" style={{ background: C.panelAlt, border: `1px solid ${C.border}` }}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-bold"><Monitor size={16} color={st.color} />{c.name}</span>
                  <Dot color={st.color} />
                </div>
                <span className="text-xs font-semibold" style={{ color: st.color }}>{st.label}</span>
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
            <span className="flex-1 truncate text-sm font-bold">{s.user?.username ?? "—"}</span>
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
