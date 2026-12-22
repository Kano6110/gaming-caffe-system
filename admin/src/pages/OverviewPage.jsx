import React from "react";
import { C, STATUS, playtimeLevel } from "../theme";
import RemainingTime from "../components/RemainingTime";
import { getComputers, getActiveSessions } from "../utils/api";
import usePoll from "../utils/usePoll";
import OverviewHeader from "../components/OverviewHeader";
import { Monitor, Users, MonitorCheck, Timer } from "lucide-react";
import { Panel, Dot } from "../components/ui";

function SectionStatus({ name, items, poll, empty }) {
  if (poll?.error) {
    return (
      <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
        <span>
          {items ? `Couldn’t refresh ${name}. Showing the last known data.` : `Couldn’t load ${name}.`}
        </span>
        <button type="button" disabled={poll.pending} onClick={poll.reload}
          aria-label={`Retry ${name}`} className="shrink-0 font-bold underline disabled:opacity-60">
          {poll.pending ? "Retrying…" : "Retry"}
        </button>
      </div>
    );
  }
  if (items?.length) return null;
  return <p role="status" className="text-sm text-slate-300">{items ? empty : `Loading ${name}…`}</p>;
}

export default function OverviewPage({ onNavigate, user }) {
  const comps = usePoll(getComputers, 5000);
  const sess = usePoll(getActiveSessions, 5000);

  return (
    <Overview username={user.username} onNavigate={onNavigate}
      computers={comps.data?.computers} computerPoll={comps}
      sessions={sess.data?.sessions} sessionPoll={sess} />
  );
}

export function Overview({ username, computers, sessions, computerPoll, sessionPoll, onNavigate }) {
  const available = computers?.filter((c) => c.status === "AVAILABLE").length;
  const online = computers?.filter((c) => c.isOnline).length;
  const low = sessions?.filter((s) => playtimeLevel(s.remainingSeconds).low).length;

  const kpis = [
    { icon: Monitor, label: "PCS ONLINE", value: online, unit: `of ${computers?.length}`, color: C.accent, poll: computerPoll },
    { icon: Users, label: "ACTIVE SESSIONS", value: sessions?.length, unit: "playing", color: C.blue, poll: sessionPoll },
    { icon: MonitorCheck, label: "AVAILABLE", value: available, unit: "free PCs", color: C.green, poll: computerPoll },
    { icon: Timer, label: "RUNNING LOW", value: low, unit: "10 min or less", color: C.amber, poll: sessionPoll },
  ];

  return (
    <div className="flex flex-col gap-6">
      <OverviewHeader username={username} />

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
              <span className="text-4xl font-extrabold tabular-nums" style={{ color: k.color }}>{k.value ?? "—"}</span>
              <span className="text-sm font-semibold" style={{ color: k.poll?.error ? C.amber : C.sub }}>
                {k.poll?.error ? (k.value == null ? "Unavailable" : "Last known") : k.value == null ? "Loading…" : k.unit}
              </span>
            </div>
          </Panel>
        ))}
      </section>

      <Panel className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold">Station map</h2>
          {onNavigate && <button onClick={() => onNavigate("computers")} className="text-[12.5px] font-bold" style={{ color: C.accent }}>Manage →</button>}
        </div>
        <SectionStatus name="computers" items={computers} poll={computerPoll} empty="No computers registered yet." />
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))" }}>
          {computers?.map((c) => {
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
        <SectionStatus name="sessions" items={sessions} poll={sessionPoll} empty="Nobody is playing right now." />
        {sessions?.map((s) => (
          <div key={s.id} className="flex items-center gap-4 py-2.5" style={{ borderTop: `1px solid ${C.border}` }}>
            <span className="flex-1 truncate text-sm font-bold">{s.user?.username ?? "—"}</span>
            <span className="w-24 text-[13.5px]" style={{ color: "#C9CFDB" }}>{s.computer?.name ?? "—"}</span>
            <span className="w-24 text-right">
              <RemainingTime seconds={s.remainingSeconds} />
            </span>
          </div>
        ))}
      </Panel>
    </div>
  );
}
