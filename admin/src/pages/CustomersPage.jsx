import React, { useState } from "react";
import { C } from "../theme";
import { createCustomer, chargeUser } from "../utils/api";
import { Panel, Button, Input, PageHeader, ErrorNote } from "../components/ui";

const PACKS = [1, 2, 3, 5];

// NOTE: the server has no "list users" endpoint yet, so this page keeps the
// customers created in this session. Add GET /users to get a real table.
export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [selId, setSelId] = useState(null);
  const [hours, setHours] = useState(3);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState({ ok: "", err: "" });
  const sel = customers.find((c) => c.id === selId);

  async function create() {
    setMsg({ ok: "", err: "" });
    try {
      const data = await createCustomer(username, password);
      setCustomers((l) => [data.user, ...l]);
      setSelId(data.user.id);
      setUsername(""); setPassword("");
      setMsg({ ok: `Created ${data.user.username}`, err: "" });
    } catch (e) { setMsg({ ok: "", err: e.message }); }
  }

  async function charge() {
    setMsg({ ok: "", err: "" });
    try {
      await chargeUser(sel.id, hours);
      setMsg({ ok: `Added ${hours} h to ${sel.username}`, err: "" });
    } catch (e) { setMsg({ ok: "", err: e.message }); }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Customers" sub="Create accounts at the counter and add playtime" />

      <div className="flex flex-wrap items-start gap-4">
        <Panel className="min-w-[320px] flex-[2]">
          <div className="pb-2 text-[11px] font-bold tracking-[0.1em]" style={{ color: C.sub }}>CUSTOMERS THIS SESSION</div>
          {customers.length === 0 && <p className="py-4 text-sm" style={{ color: C.sub }}>No customers yet. Create one on the right.</p>}
          {customers.map((c) => (
            <button key={c.id} onClick={() => setSelId(c.id)} className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left"
              style={{ borderTop: `1px solid ${C.border}`, background: c.id === selId ? "rgba(139,92,246,.07)" : "transparent" }}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-extrabold" style={{ background: "#1B2230" }}>{c.username[0].toUpperCase()}</span>
              <span className="text-sm font-bold">{c.username}</span>
            </button>
          ))}
        </Panel>

        <div className="flex min-w-[320px] flex-1 flex-col gap-4">
          <Panel className="flex flex-col gap-4">
            <div>
              <div className="text-[11px] font-bold tracking-[0.12em]" style={{ color: C.sub }}>ADD PLAYTIME</div>
              <div className="text-xl font-extrabold">{sel ? sel.username : "Select a customer"}</div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PACKS.map((h) => (
                <button key={h} onClick={() => setHours(h)} className="rounded-lg py-3 text-sm font-extrabold"
                  style={{ background: hours === h ? C.accent : C.panelAlt, color: hours === h ? "#17112B" : C.text, border: `1px solid ${hours === h ? C.accent : C.border}` }}>
                  {h} h
                </button>
              ))}
            </div>
            <Button variant="primary" disabled={!sel} onClick={charge}>Add {hours} hours</Button>
          </Panel>

          <Panel className="flex flex-col gap-3">
            <h2 className="text-base font-extrabold">New customer</h2>
            <Input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
            <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button disabled={!username || !password} onClick={create}>Create account</Button>
          </Panel>

          {msg.ok && <p className="text-sm" style={{ color: C.green }}>{msg.ok}</p>}
          <ErrorNote msg={msg.err} />
        </div>
      </div>
    </div>
  );
}
