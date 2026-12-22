import React from "react";
import { C } from "../theme";

export const Panel = ({ children, className = "", style }) => (
  <div className={`rounded-2xl p-5 ${className}`} style={{ background: C.panel, border: `1px solid ${C.border}`, ...style }}>
    {children}
  </div>
);

export const Dot = ({ color }) => (
  <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} />
);

export const Button = ({ variant = "ghost", className = "", ...p }) => {
  const v = {
    primary: { background: C.primary, color: "#fff", border: "none" },
    danger: { background: C.red, color: "#fff", border: "none" },
    ghost: { background: "transparent", color: C.text, border: `1px solid ${C.border}` },
    dangerGhost: { background: "transparent", color: "#FF6B79", border: "1px solid #3A2228" },
  }[variant];
  return <button {...p} className={`rounded-xl px-4 py-2.5 text-[13px] font-extrabold disabled:opacity-50 ${className}`} style={v} />;
};

export const Input = (p) => (
  <input
    {...p}
    className="w-full rounded-lg px-3 py-2.5 text-sm focus:outline-2 focus:outline-violet-400"
    style={{ background: C.panelAlt, border: `1px solid ${C.border}`, color: C.text }}
  />
);

export const PageHeader = ({ title, sub, right }) => (
  <header className="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h1 className="text-[26px] font-extrabold tracking-tight">{title}</h1>
      <p className="text-[13.5px]" style={{ color: C.sub }}>{sub}</p>
    </div>
    {right}
  </header>
);

export const ErrorNote = ({ msg }) =>
  msg ? <p className="text-sm" style={{ color: "#FF6B79" }}>{msg}</p> : null;
