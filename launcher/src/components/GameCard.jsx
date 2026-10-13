import React from "react";
import { C } from "../theme";

// NOTE: uses a gradient + stylized text wordmark, not real box art/logos —
// those are copyrighted per-game assets you'd need to license separately.
// Swap the gradient div below for an <img src={game.coverUrl}> once you
// have rights to real cover art.
export default function GameCard({ game, onPlay }) {
  return (
    <div className="overflow-hidden rounded-xl" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
      <div
        className="flex h-28 items-center justify-center px-3"
        style={{ background: `linear-gradient(135deg, ${game.grad[0]}, ${game.grad[1]})` }}
      >
        <span className="text-center text-[16px] font-black uppercase leading-tight text-white" style={{ letterSpacing: "0.02em" }}>
          {game.name}
        </span>
      </div>
      <div className="flex flex-col gap-2.5 p-3.5">
        <div className="text-[13px] font-semibold" style={{ color: C.text }}>
          {game.name.charAt(0) + game.name.slice(1).toLowerCase()}
        </div>
        <button
          onClick={() => onPlay?.(game)}
          className="rounded-lg py-2 text-[12.5px] font-bold"
          style={{ background: C.lime, color: "#0A1400" }}
        >
          PLAY
        </button>
      </div>
    </div>
  );
}