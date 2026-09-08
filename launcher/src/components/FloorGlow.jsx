import React from "react";
import { C } from "../theme";

export default function FloorGlow() {
  const bars = Array.from({ length: 7 }, (_, i) => i);
  return (
    <div className="pointer-events-none absolute bottom-0 left-0 right-0 flex items-end justify-center gap-4 px-10 pb-6 opacity-50">
      {bars.map((i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div className="h-16 w-14 rounded-md" style={{ background: "#12161F", border: `1px solid ${C.border}` }} />
          <div className="h-1 w-10 rounded-full" style={{ background: i % 2 === 0 ? "#4CC9F0" : "#C77DFF", filter: "blur(2px)" }} />
        </div>
      ))}
    </div>
  );
}