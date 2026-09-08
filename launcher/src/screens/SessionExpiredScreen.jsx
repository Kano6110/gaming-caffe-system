import React from "react";
import { Clock, Headphones } from "lucide-react";
import { C } from "../theme";

export default function SessionExpiredScreen({ onReturnToLogin }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-8 text-center" style={{ background: C.bg }}>
      <div className="motion relative flex h-20 w-20 items-center justify-center rounded-full" style={{ border: `2px solid ${C.red}` }}>
        <span
          className="motion absolute inset-0 rounded-full"
          style={{ border: `2px solid ${C.red}`, animation: "pulseRing 2s ease-out infinite" }}
        />
        <Clock size={30} style={{ color: C.red }} />
      </div>
      <div>
        <h1 className="text-[22px] font-bold" style={{ color: C.text }}>Session Expired</h1>
        <p className="mt-1.5 max-w-xs text-[13.5px]" style={{ color: C.sub }}>
          Your playtime has ended. Please logout or contact the staff to add more time.
        </p>
      </div>
      <div className="mt-2 flex w-full max-w-xs flex-col gap-2.5">
        <button onClick={onReturnToLogin} className="rounded-xl py-3 text-[13.5px] font-bold text-white" style={{ background: C.red }}>
          RETURN TO LOGIN
        </button>
        <button
          className="flex items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-medium"
          style={{ background: C.panel, border: `1px solid ${C.border}`, color: C.text }}
        >
          <Headphones size={15} style={{ color: C.sub }} />
          Contact Staff
        </button>
      </div>
    </div>
  );
}