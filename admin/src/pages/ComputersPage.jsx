import React, { useState } from "react";
import { C, STATUS } from "../theme";
import { getComputers, updateComputer, deleteComputer } from "../utils/api";
import usePoll from "../utils/usePoll";
import { Panel, Dot, Button, Input, PageHeader, ErrorNote } from "../components/ui";

const MODES = ["AVAILABLE", "MAINTENANCE", "DISABLED"];
const ago = (iso) => {
  if (!iso) return "never";
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  return s < 60 ? `${s} s ago` : `${Math.floor(s / 60)} min ago`;
};

export default function ComputersPage({ user }) {
  const { data, error, reload } = usePoll(getComputers, 5000);
  const [filter, setFilter] = useState("ALL");
  const [selId, setSelId] = useState(null);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");

  const all = data?.computers ?? [];
  const rows = filter === "ALL" ? all : all.filter((c) => c.status === filter);
  const sel = all.find((c) => c.id === selId);
  const isAdmin = user.role === "ADMIN"; // PATCH/DELETE are ADMIN-only on the server

  const run = async (fn) => {
    setErr("");
    try { await fn(); await reload(); } catch (e) { setErr(e.message); }
  };

  const select = (c) => { setSelId(c.id); setName(c.name); };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Computers" sub={`${all.length} registered · offline after 60 s without a heartbeat`} />
      <ErrorNote msg={error || err} />

      <div className="flex flex-wrap gap-2">
        {["ALL", "IN_USE", "AVAILABLE", "OFFLINE", "MAINTENANCE"].map((f) => {
          const on = filter === f;
          return (
            <button key={f} onClick={() => setFilter(f)} className="rounded-full px-3.5 py-2 text-[13px] font-bold"
              style={{ background: on ? "rgba(139,92,246,.14)" : C.panel, color: on ? C.accent : "#A4ACBD", border: `1px solid ${on ? "rgba(139,92,246,.45)" : C.border}` }}>
              {f === "ALL" ? "All" : STATUS[f].label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <Panel className="min-w-[560px] flex-[3]">
          <div className="grid gap-3 pb-2 text-[11px] font-bold tracking-[0.1em]" style={{ gridTemplateColumns: "1.2fr 1.2fr 1.2fr 1.2fr 1fr", color: C.sub }}>
            <span>NAME</span><span>STATUS</span><span>IP ADDRESS</span><span>HEARTBEAT</span><span className="text-right">MODE</span>
          </div>
          {rows.map((c) => {
            const st = STATUS[c.status] ?? STATUS.OFFLINE;
            return (
              <button key={c.id} onClick={() => select(c)} className="grid w-full items-center gap-3 rounded-lg px-2 py-3 text-left"
                style={{ gridTemplateColumns: "1.2fr 1.2fr 1.2fr 1.2fr 1fr", borderTop: `1px solid ${C.border}`, background: c.id === selId ? "rgba(139,92,246,.07)" : "transparent" }}>
                <span className="text-sm font-extrabold">{c.name}</span>
                <span className="flex items-center gap-2 text-[13px] font-bold" style={{ color: st.color }}><Dot color={st.color} />{st.label}</span>
                <span className="text-[13.5px] tabular-nums" style={{ color: "#C9CFDB" }}>{c.ipAddress}</span>
                <span className="text-[13px]" style={{ color: c.status === "OFFLINE" ? "#FF6B79" : C.sub }}>{ago(c.lastHeartbeat)}</span>
                <span className="text-right text-[11px] font-extrabold tracking-wide" style={{ color: c.mode === "MAINTENANCE" ? C.amber : C.sub }}>{c.mode}</span>
              </button>
            );
          })}
        </Panel>

        <Panel className="flex min-w-[300px] flex-1 flex-col gap-4">
          {!sel ? (
            <p className="text-sm" style={{ color: C.sub }}>Select a computer to edit it.</p>
          ) : (
            <>
              <div>
                <div className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>SELECTED</div>
                <div className="text-2xl font-extrabold">{sel.name}</div>
                <div className="text-xs tabular-nums" style={{ color: C.dim }}>{sel.machineId}</div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>DISPLAY NAME</span>
                <div className="flex gap-2">
                  <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!isAdmin} />
                  <Button disabled={!isAdmin || !name || name === sel.name} onClick={() => run(() => updateComputer(sel.id, { name }))}>Save</Button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>MODE</span>
                <div className="flex flex-wrap gap-1.5 rounded-xl p-1" style={{ background: C.panelAlt, border: `1px solid ${C.border}` }}>
                  {MODES.map((m) => (
                    <button key={m} disabled={!isAdmin} onClick={() => run(() => updateComputer(sel.id, { mode: m }))}
                      className="grow rounded-lg px-2 py-2 text-[11.5px] font-extrabold"
                      style={{ background: sel.mode === m ? C.accent : "transparent", color: sel.mode === m ? "#17112B" : C.sub }}>
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <Button variant="dangerGhost" disabled={!isAdmin}
                onClick={() => confirm(`Remove ${sel.name}?`) && run(async () => { await deleteComputer(sel.id); setSelId(null); })}>
                Remove computer
              </Button>
              {!isAdmin && <p className="text-xs" style={{ color: C.dim }}>Only an administrator can change computers.</p>}
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
