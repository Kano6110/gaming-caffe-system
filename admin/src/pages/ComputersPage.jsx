import React, { useEffect, useRef, useState } from "react";
import { C, STATUS, stationStatus } from "../theme";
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
  const [query, setQuery] = useState("");
  const [selId, setSelId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [renameResult, setRenameResult] = useState(null);
  const [err, setErr] = useState("");
  const dialog = useRef(null);
  const [removing, setRemoving] = useState(false);
  const [removed, setRemoved] = useState("");

  const all = data?.computers ?? [];
  const term = query.trim().toLowerCase();
  const matches = term ? all.filter((c) =>
    [c.name, c.ipAddress, c.machineId].some(value => value?.toLowerCase().includes(term))
  ) : all;
  const rows = filter === "ALL" ? matches : matches.filter((c) => c.status === filter);
  const sel = rows.find((c) => c.id === selId);
  const filtering = !!term || filter !== "ALL";

  // Don't restore a hidden editor when filters are cleared.
  useEffect(() => {
    if (selId != null && !sel) {
      setSelId(null);
      setDraft(null);
      setErr("");
    }
  }, [selId, sel]);
  const isAdmin = user.role === "ADMIN"; // PATCH/DELETE are ADMIN-only on the server
  const blocked = error ? "Refresh the computer list before removal."
    : sel?.hasOpenSession || sel?.currentSession ? "Wait for the customer session to close before removal."
    : sel?.isOnline !== false ? "Stop the launcher and wait until the computer is offline."
    : "";

  async function removeSelected() {
    if (!isAdmin || !sel || blocked || removing) return;
    setRemoving(true);
    setErr("");
    setRemoved("");
    setRenameResult(null);
    try {
      await deleteComputer(sel.id);
      setRemoved(`Removed ${sel.name}.`);
      setSelId(null);
      setDraft(null);
    } catch (error) {
      setErr(error.message);
    } finally {
      dialog.current?.close();
      setRemoving(false);
      await reload();
    }
  }

  const run = async (fn) => {
    setErr("");
    try { await fn(); await reload(); } catch (e) { setErr(e.message); }
  };

  const select = (c) => {
    if (c.id === selId) return;
    setSelId(c.id);
    setRemoved("");
    setDraft(null);
    setErr("");
    setRenameResult(null);
  };

  const name = draft?.value ?? sel?.name ?? "";
  const trimmed = name.trim();
  const conflict = draft && draft.original !== sel?.name;
  const validation = conflict ? "This name changed elsewhere. Cancel to load the latest name."
    : !trimmed ? "Enter a computer name."
    : trimmed.length > 64 ? "Use 64 characters or fewer." : "";
  const canSave = isAdmin && sel && draft && !validation && trimmed !== sel.name && savingId == null;

  async function rename(event) {
    event.preventDefault();
    if (!canSave) return;
    setSavingId(sel.id);
    setRenameResult(null);
    try {
      const { computer } = await updateComputer(sel.id, { name: trimmed });
      setDraft(current => current === draft ? null : current);
      setRenameResult({ message: `Renamed ${sel.name} to ${computer.name}.` });
      await reload();
    } catch (error) {
      setRenameResult({ failed: true, message: `Could not rename ${sel.name}. ${error.message}` });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Computers" sub="Computers go offline after 60 seconds without a heartbeat." />
      <ErrorNote msg={error || err} />
      {removed && <p role="status" className="text-sm text-green-400">{removed}</p>}
      {renameResult && (
        <p role={renameResult.failed ? "alert" : "status"} className="text-sm"
          style={{ color: renameResult.failed ? C.red : C.green }}>
          {renameResult.message}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-64 flex-1">
          <Input type="search" aria-label="Search computers" placeholder="Search by name, IP address or machine ID"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <span role="status" className="text-sm text-slate-300">
          {data ? `${rows.length} of ${all.length} computers` : error ? "Unavailable" : "Loading…"}
        </span>
        {filtering && <Button onClick={() => { setQuery(""); setFilter("ALL"); }}>Clear filters</Button>}
      </div>

      <div className="flex flex-wrap gap-2">
        {["ALL", ...Object.keys(STATUS)].map((f) => {
          const on = filter === f;
          return (
            <button key={f} aria-pressed={on} onClick={() => setFilter(f)} className="rounded-full px-3.5 py-2 text-[13px] font-bold"
              style={{ background: on ? "rgba(139,92,246,.14)" : C.panel, color: on ? C.accent : "#A4ACBD", border: `1px solid ${on ? "rgba(139,92,246,.45)" : C.border}` }}>
              {f === "ALL" ? "All" : STATUS[f].label}
              {data && <span className="ml-2 tabular-nums">{f === "ALL" ? matches.length : matches.filter(c => c.status === f).length}</span>}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <Panel className="min-w-[560px] flex-[3]">
          <div className="grid gap-3 pb-2 text-[11px] font-bold tracking-[0.1em]" style={{ gridTemplateColumns: "1.2fr 1.2fr 1.2fr 1.2fr 1fr", color: C.sub }}>
            <span>NAME</span><span>STATUS</span><span>IP ADDRESS</span><span>HEARTBEAT</span><span className="text-right">MODE</span>
          </div>
          {data && rows.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-300">
              {all.length ? "No computers match these filters." : "No computers registered yet."}
            </p>
          )}
          {rows.map((c) => {
            const st = stationStatus(c);
            return (
              <button key={c.id} aria-pressed={c.id === selId} onClick={() => select(c)} className="grid w-full items-center gap-3 rounded-lg px-2 py-3 text-left"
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
            <p className="text-sm" style={{ color: C.sub }}>Select a computer to view its details.</p>
          ) : (
            <>
              <div>
                <div className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>SELECTED</div>
                <div className="text-2xl font-extrabold">{sel.name}</div>
                <div className="mt-1 text-sm font-semibold" style={{ color: STATUS[sel.status]?.color }}>
                  {stationStatus(sel).label} · {sel.isOnline ? "Heartbeat current" : "No recent heartbeat"}
                </div>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-slate-400">IP address</dt><dd>{sel.ipAddress}</dd>
                <dt className="text-slate-400">Heartbeat</dt><dd>{ago(sel.lastHeartbeat)}</dd>
                <dt className="text-slate-400">Machine ID</dt><dd className="select-all break-all font-mono text-xs">{sel.machineId}</dd>
              </dl>

              {isAdmin && (
                <form className="flex flex-col gap-2" onSubmit={rename}>
                  <label htmlFor="station-name" className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>DISPLAY NAME</label>
                  <Input id="station-name" value={name} disabled={savingId === sel.id}
                    aria-invalid={Boolean(validation)} aria-describedby="name-help"
                    onChange={(event) => {
                      setDraft({ original: draft?.original ?? sel.name, value: event.target.value });
                      setRenameResult(null);
                    }} />
                  <p id="name-help" className="text-xs" style={{ color: validation ? C.red : C.sub }}>
                    {validation || `${trimmed.length}/64 characters`}
                  </p>
                  <div className="flex gap-2">
                    <Button type="submit" variant="primary" disabled={!canSave}>
                      {savingId === sel.id ? "Saving…" : "Save name"}
                    </Button>
                    {draft && <Button type="button" disabled={savingId === sel.id}
                      onClick={() => { setDraft(null); setRenameResult(null); }}>Cancel</Button>}
                  </div>
                </form>
              )}

              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>MODE</span>
                {sel.currentSession && (
                  <p className="text-sm text-amber-200">
                    {sel.mode === "MAINTENANCE"
                      ? "The current customer can finish playing. New logins are blocked until you select Available."
                      : "Maintenance lets the current customer finish playing and blocks new logins."}
                  </p>
                )}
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

              {isAdmin && (
                <>
                  <Button variant="dangerGhost" disabled={!!blocked || removing || savingId === sel.id}
                    onClick={() => dialog.current.showModal()}>Remove computer</Button>
                  {blocked && <p className="text-xs text-slate-300">{blocked}</p>}
                  <dialog ref={dialog} aria-labelledby="remove-title" onCancel={e => removing && e.preventDefault()}
                    className="m-auto w-full max-w-md rounded-2xl border border-slate-700 bg-slate-800 p-6 text-slate-100 backdrop:bg-black/70">
                    <h2 id="remove-title" className="break-all text-xl font-bold">Remove {sel.name}?</h2>
                    <p className="mt-2 break-all font-mono text-xs text-slate-300">{sel.machineId}</p>
                    <p className="my-4 text-sm">Session and payment history will remain, but past sessions will lose their link to this computer. Restarting the launcher can register it again.</p>
                    {blocked && <p role="alert" className="mb-4 text-sm text-amber-300">{blocked}</p>}
                    <div className="flex justify-end gap-3">
                      <Button disabled={removing} onClick={() => dialog.current.close()}>Cancel</Button>
                      <Button variant="danger" disabled={!!blocked || removing} onClick={removeSelected}>
                        {removing ? "Removing…" : "Confirm removal"}
                      </Button>
                    </div>
                  </dialog>
                </>
              )}
              {!isAdmin && <p className="text-xs" style={{ color: C.dim }}>Only an administrator can change computers.</p>}
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
