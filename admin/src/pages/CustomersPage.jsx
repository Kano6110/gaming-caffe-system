import React, { useCallback, useEffect, useState } from "react";
import { C, fmtTime } from "../theme";
import { createCustomer, chargeUser, getCustomers } from "../utils/api";
import usePoll from "../utils/usePoll";
import CustomerRegistration from "../components/CustomerRegistration";
import CustomerProfile from "../components/CustomerProfile";
import { Panel, Button, Input, PageHeader, ErrorNote } from "../components/ui";

const PACKS = [1, 2, 3, 5];

const firstPage = { search: "", isActive: "", page: 1 };

export default function CustomersPage({ user }) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(firstPage);
  const [saving, setSaving] = useState(false);
  const [selId, setSelId] = useState(null);
  const [profileId, setProfileId] = useState(null);
  const [hours, setHours] = useState(3);
  const [msg, setMsg] = useState({ ok: "", err: "" });
  // Wait for a pause in typing before sending the next search.
  useEffect(() => {
    if (query.search === search.trim()) return;
    const timer = setTimeout(() => {
      setQuery(current => ({ ...current, search: search.trim(), page: 1 }));
    }, 250);
    return () => clearTimeout(timer);
  }, [search, query.search]);

  const load = useCallback(async () => {
    const result = await getCustomers(query);
    return { ...result, query };
  }, [query]);
  const { data, error, reload, pending } = usePoll(load);
  // Previous results must never be selectable under a different search.
  const current = data?.query === query && query.search === search.trim() ? data : null;
  const customers = current?.customers ?? [];
  const pagination = current?.pagination;
  const sel = customers.find(c => c.id === selId);

  useEffect(() => {
    if (current && selId && !sel) setSelId(null);
  }, [current, selId, sel]);

  function changeQuery(next) {
    setSelId(null);
    setQuery(next);
    setMsg({ ok: "", err: "" });
  }

  async function create(username, password) {
    setSaving(true);
    setMsg({ ok: "", err: "" });
    try {
      const data = await createCustomer(username, password);
      setSearch("");
      setQuery({ ...firstPage });
      setSelId(data.user.id);
      setMsg({ ok: `Created ${data.user.username}. You can now add playtime.`, err: "" });
    } finally { setSaving(false); }
  }

  async function charge() {
    if (saving || !sel || error) return;
    setSaving(true);
    setMsg({ ok: "", err: "" });
    try {
      await chargeUser(sel.id, hours);
      setMsg({ ok: `Added ${hours} h to ${sel.username}`, err: "" });
      await reload();
    } catch (e) { setMsg({ ok: "", err: e.message }); }
    finally { setSaving(false); }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Customers" sub="Create accounts at the counter and add playtime" />

      <div className="flex flex-wrap items-start gap-4">
        <Panel className="min-w-[320px] flex-[2]">
          <div className="flex flex-wrap gap-2">
            <div className="min-w-48 flex-1">
              <Input type="search" aria-label="Search customers" placeholder="Search username or customer ID"
                maxLength={100} disabled={saving} value={search} onChange={e => {
                  setSearch(e.target.value);
                  setSelId(null);
                  setMsg({ ok: "", err: "" });
                }} />
            </div>
            <select aria-label="Account status" className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm"
              disabled={saving} value={query.isActive}
              onChange={e => changeQuery({ ...query, isActive: e.target.value, page: 1 })}>
              <option value="">All accounts</option>
              <option value="true">Active</option>
              <option value="false">Disabled</option>
            </select>
          </div>
          <div className="my-4 flex items-center justify-between text-sm text-slate-300">
            <span role="status">{pagination ? `${pagination.total} customer${pagination.total === 1 ? "" : "s"}` : error ? "Unavailable" : "Loading customers…"}</span>
            {(search || query.isActive) && <button disabled={saving} className="text-violet-300"
              onClick={() => { setSearch(""); changeQuery(firstPage); }}>Clear filters</button>}
          </div>
          {error && <div role="alert" className="mb-3 flex items-center justify-between gap-2 text-sm text-amber-300">
            {current ? "Could not refresh. Showing last known balances." : "Could not load customers."}
            <Button disabled={pending} onClick={reload}>Retry</Button>
          </div>}
          {current && !error && !customers.length && <p className="py-4 text-sm text-slate-300">
            {search || query.isActive ? "No customers match these filters." : "No customers on this page."}
          </p>}
          <div className="max-h-[50vh] overflow-y-auto" key={JSON.stringify(query)}>
          {customers.map((c) => (
            <button key={c.id} aria-pressed={c.id === selId} disabled={saving}
              onClick={() => { setSelId(c.id); setMsg({ ok: "", err: "" }); }}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:brightness-125"
              style={{ borderTop: `1px solid ${C.border}`, background: c.id === selId ? "rgba(139,92,246,.07)" : "transparent" }}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-extrabold" style={{ background: "#1B2230" }}>{c.username[0].toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{c.username}</span>
                <span className="block text-xs" style={{ color: c.isActive ? C.green : C.red }}>{c.isActive ? "Active" : "Disabled"}</span>
              </span>
              <span className="text-right text-sm font-bold tabular-nums">{fmtTime(c.remainingSeconds)}
                <span className="block text-xs font-normal text-slate-400">Remaining</span>
              </span>
            </button>
          ))}
          </div>
          {pagination && (pagination.totalPages > 1 || query.page > 1) && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <Button disabled={saving || query.page === 1} onClick={() => changeQuery({ ...query, page: query.page - 1 })}>Previous</Button>
              <span>Page {query.page} of {pagination.totalPages}</span>
              <Button disabled={saving || query.page >= pagination.totalPages} onClick={() => changeQuery({ ...query, page: query.page + 1 })}>Next</Button>
            </div>
          )}
        </Panel>

        <div className="flex min-w-[320px] flex-1 flex-col gap-4">
          <Panel className="flex flex-col gap-4">
            <div>
              <div className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>ADD PLAYTIME</div>
              <div className="text-xl font-extrabold">{sel ? sel.username : "Select a customer"}</div>
              {sel && (
                <>
                  <div className="mt-1 break-all font-mono text-xs text-slate-400">{sel.id}</div>
                  <button type="button" className="mt-2 text-sm font-semibold text-violet-300 hover:underline"
                    onClick={() => setProfileId(sel.id)}>View profile</button>
                </>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PACKS.map((h) => (
                <button key={h} disabled={saving} onClick={() => setHours(h)} className="rounded-lg py-3 text-sm font-extrabold"
                  style={{ background: hours === h ? C.accent : C.panelAlt, color: hours === h ? "#17112B" : C.text, border: `1px solid ${hours === h ? C.accent : C.border}` }}>
                  {h} h
                </button>
              ))}
            </div>
            <Button variant="primary" disabled={!sel || saving || !!error} onClick={charge}>Add {hours} {hours === 1 ? "hour" : "hours"}</Button>
          </Panel>

          <CustomerRegistration disabled={saving} onCreate={create} />
          {profileId && <CustomerProfile key={profileId} customerId={profileId}
            isAdmin={user.role === "ADMIN"} onUpdated={() => {
              setMsg({ ok: "", err: "" });
              return reload();
            }} onClose={() => setProfileId(null)} />}

          {msg.ok && <p role="status" className="text-sm" style={{ color: C.green }}>{msg.ok}</p>}
          <ErrorNote msg={msg.err} />
        </div>
      </div>
    </div>
  );
}
