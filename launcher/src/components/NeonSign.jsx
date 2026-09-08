import React from "react";
export default function NeonSign() {
  const lines = [
    { text: "EAT", color: "#FF5C7A" },
    { text: "SLEEP", color: "#4CC9F0" },
    { text: "GAME", color: "#A6FF3A" },
    { text: "REPEAT", color: "#C77DFF" },
  ];
  return (
    <div className="relative z-10 flex flex-col items-start gap-1 pl-10">
      {lines.map((l, i) => (
        <div
          key={l.text}
          className="motion text-[52px] font-black leading-[1.05] tracking-tight"
          style={{
            color: l.color,
            textShadow: `0 0 10px ${l.color}99, 0 0 30px ${l.color}66, 0 0 60px ${l.color}33`,
            animation: `neonFlicker ${6 + i}s linear infinite`,
          }}
        >
          {l.text}
        </div>
      ))}
    </div>
  );
}