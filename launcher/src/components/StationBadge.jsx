import React from "react";
import { Gamepad2 } from "lucide-react";
import { C } from "../theme";

export const StationContext = React.createContext({ name: "Station", status: "Connecting", ready: false });

export default function StationBadge() {
  const { name, status, ready } = React.useContext(StationContext);
  return (
    <div
      className="flex items-center gap-2 rounded-full px-3.5 py-1.5"
      style={{ background: C.panelAlt, border: `1px solid ${C.border}` }}
    >
      <Gamepad2 size={13} style={{ color: C.sub }} />
      <span className="text-[12px] font-medium" style={{ color: C.text }}>{name}</span>
      <span className="motion h-1.5 w-1.5 rounded-full" style={{ background: ready ? C.lime : C.red }} />
      <span role="status" className="text-[11px]" style={{ color: C.sub }}>{status}</span>
    </div>
  );
}
