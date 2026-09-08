import React from "react";
import { Gamepad2 } from "lucide-react";
import { C } from "../theme";

// TODO: `name` should come from GET /computers/by-machine/:machineId on
// app startup, not be hardcoded — see the machineId discussion in project
// notes. Pass it down as a prop from App.jsx once that call is wired up.
export default function StationBadge({ name = "PC-07" }) {
  return (
    <div
      className="flex items-center gap-2 rounded-full px-3.5 py-1.5"
      style={{ background: C.panelAlt, border: `1px solid ${C.border}` }}
    >
      <Gamepad2 size={13} style={{ color: C.sub }} />
      <span className="text-[12px] font-medium" style={{ color: C.text }}>{name}</span>
      <span className="motion h-1.5 w-1.5 rounded-full" style={{ background: C.lime, animation: "pulseDot 2s ease-in-out infinite" }} />
      <span className="text-[11px]" style={{ color: C.sub }}>Online</span>
    </div>
  );
}