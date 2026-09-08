import React from "react";
import { Gamepad2 } from "lucide-react";
import { C } from "../theme";

export default function Logo({ size = 22 }) {
  return (
    <div className="flex items-center gap-2">
      <Gamepad2 size={size} style={{ color: C.lime }} />
      <div>
        <div className="text-[15px] font-bold leading-none" style={{ color: C.text }}>GAMING CAFÉ</div>
      </div>
    </div>
  );
}