import React from "react";
import { fmtTime, playtimeLevel } from "../theme";

export default function RemainingTime({ seconds }: { seconds?: number | null }) {
  const level = playtimeLevel(seconds);
  return (
    <span className="inline-flex flex-col items-center rounded-lg px-2 py-1"
      style={{ color: level.color, backgroundColor: level.color + "14" }}>
      <span className="whitespace-nowrap text-sm font-bold tabular-nums">{fmtTime(seconds)}</span>
      <span className="text-[11px] font-semibold">{level.label}</span>
    </span>
  );
}
