import React from "react";
import { useState } from "react";
import { Gamepad2, Home, User, Settings, Search, ChevronDown, ArrowLeft } from "lucide-react";
import { C, GAMES } from "../theme";
import Logo from "../components/Logo";
import StationBadge from "../components/StationBadge";
import GameCard from "../components/GameCard";
import BottomNav from "../components/BottomNav";

export default function GamesScreen({ onNavigate }) {
  const [query, setQuery] = useState("");
  const filtered = GAMES.filter((g) => g.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="flex h-full" style={{ background: C.bg }}>
      <div className="hidden w-20 flex-col items-center gap-6 border-r py-6 lg:flex" style={{ borderColor: C.border }}>
        <Gamepad2 size={20} style={{ color: C.lime }} />
        {[
          { id: "home", icon: Home },
          { id: "games", icon: Gamepad2, active: true },
          { id: "profile", icon: User },
          { id: "settings", icon: Settings },
        ].map(({ id, icon: Icon, active }) => (
          <button key={id} onClick={() => onNavigate(id)} className="relative flex flex-col items-center gap-1">
            {active && <span className="absolute -left-3 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full" style={{ background: C.lime }} />}
            <Icon size={19} style={{ color: active ? C.lime : C.sub }} />
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col">
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: C.border }}>
          <Logo size={20} />
          <StationBadge />
        </div>

        <div className="flex-1 overflow-auto px-6 py-6">
          <div className="mx-auto flex w-full max-w-6xl flex-col">
            <button onClick={() => onNavigate("home")} className="mb-3 flex items-center gap-1.5 text-[12.5px] font-medium" style={{ color: C.sub }}>
              <ArrowLeft size={14} />
              Games Library
            </button>
            <h1 className="text-[20px] font-bold" style={{ color: C.text }}>Games Library</h1>
            <p className="mt-0.5 text-[13.5px]" style={{ color: C.sub }}>Choose your game and start playing</p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <div className="flex flex-1 items-center gap-2 rounded-xl px-3.5 py-2.5" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
                <Search size={15} style={{ color: C.sub }} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search games..."
                  className="w-full bg-transparent text-[13px] outline-none"
                  style={{ color: C.text }}
                />
              </div>
              <button
                className="flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-[13px]"
                style={{ background: C.panel, border: `1px solid ${C.border}`, color: C.text }}
              >
                All Games
                <ChevronDown size={14} style={{ color: C.sub }} />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filtered.map((g) => <GameCard key={g.name} game={g} />)}
              <div
                className="flex flex-col items-center justify-center gap-2 rounded-xl py-6"
                style={{ border: `1.5px dashed ${C.border}`, color: C.dim }}
              >
                <Gamepad2 size={22} />
                <div className="text-center text-[12px]">
                  More Games
                  <div style={{ color: C.dim }}>Coming Soon</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <BottomNav active="games" onNavigate={onNavigate} />
      </div>
    </div>
  );
}