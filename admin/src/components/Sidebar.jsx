import React from "react";
import { LayoutDashboard, Monitor, Users, Clock, LogOut, Gamepad2 } from "lucide-react";
import { C } from "../theme";

const ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "computers", label: "Computers", icon: Monitor },
  { id: "customers", label: "Customers", icon: Users },
  { id: "sessions", label: "Sessions", icon: Clock },
];

export default function Sidebar({ page, onNavigate, user, onLogout, onExit }) {
  return (
    <aside className="flex w-52 xl:w-60 shrink-0 flex-col gap-7 overflow-y-auto px-4 py-6" style={{ background: C.side, borderRight: `1px solid ${C.border}` }}>
      <div className="flex items-center gap-2.5 px-2">
        <span className="rounded-xl bg-linear-to-br from-violet-500 to-blue-600 p-2"><Gamepad2 size={23} /></span>
        <div className="leading-tight">
          <div className="text-[15px] font-extrabold tracking-wide">GAMING CAFÉ</div>
          <div className="text-[10px] font-bold tracking-[0.18em]" style={{ color: C.accent }}>ADMIN</div>
        </div>
      </div>

      <nav aria-label="Main" className="flex flex-col gap-1">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const on = page === id;
          return (
            <button
              key={id}
              aria-current={on ? "page" : undefined}
              disabled={!!onExit}
              title={onExit ? "Navigation disabled in demo" : undefined}
              onClick={() => onNavigate(id)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold enabled:hover:bg-slate-800"
              style={on ? { background: "#291F50", color: C.accent, boxShadow: "inset 3px 0 #8B5CF6" } : { color: C.sub }}
            >
              <Icon size={18} /> {label}
            </button>
          );
        })}
      </nav>

      {onExit ? (
        <button onClick={onExit} className="mt-auto rounded-xl bg-violet-600 px-3 py-2 text-white hover:bg-violet-500">
          Exit demo
        </button>
      ) : (
        <div className="mt-auto flex items-center gap-3 px-1">
          <span className="flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-extrabold" style={{ background: "#1B2230" }}>
            {user.username.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]">
            <div className="text-[13.5px] font-bold">{user.username}</div>
            <div className="text-[11.5px]" style={{ color: C.sub }}>{user.role === "ADMIN" ? "Administrator" : "Staff"}</div>
          </div>
          <button onClick={onLogout} aria-label="Log out" className="rounded-lg p-2" style={{ border: `1px solid ${C.border}`, color: C.red }}>
            <LogOut size={16} />
          </button>
        </div>
      )}
    </aside>
  );
}
