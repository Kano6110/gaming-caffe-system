import React from "react";
import { C } from "../theme";

export default function QuickAction({ icon: Icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-medium"
      style={{ background: C.panel, border: `1px solid ${C.border}`, color: C.text }}
    >
      <Icon size={15} style={{ color: C.sub }} />
      {label}
    </button>
  );
}