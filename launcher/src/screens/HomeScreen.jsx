import React from "react";
import { RefreshCw, LockKeyhole, Flag, Timer, Clock } from "lucide-react";
import { C } from "../theme";
import { fmtHMS } from "../utils/format";
import StationBadge from "../components/StationBadge";
import TopBar from "../components/TopBar";
import QuickAction from "../components/QuickAction";
import BottomNav from "../components/BottomNav";

export default function HomeScreen({ session, onNavigate, onLogout }) {
  const low = session.remainingSeconds <= 600;
  const pct = Math.max(0, Math.min(100, (session.remainingSeconds / session.totalSeconds) * 100));

  return (
    <div className="flex h-full flex-col" style={{ background: C.bg }}>
      <TopBar onLogout={onLogout} />

      <div className="flex flex-1 flex-col overflow-auto px-6 py-6">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-[22px] font-bold" style={{ color: C.text }}>
                Welcome, {session.username}! 👋
              </h1>
              <p className="mt-0.5 text-[13.5px]" style={{ color: C.sub }}>Enjoy your game time</p>
            </div>
            <StationBadge />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
            <div className="rounded-2xl p-5" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
              <div className="text-[11px] font-semibold tracking-[0.1em]" style={{ color: C.sub }}>REMAINING TIME</div>
              <div className="mt-1 text-[38px] font-black tabular-nums leading-none" style={{ color: low ? C.red : C.lime }}>
                {fmtHMS(session.remainingSeconds)}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[12.5px]" style={{ color: C.sub }}>
                <Timer size={13} />
                Remaining
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full" style={{ background: C.border }}>
                <div
                  className="h-full rounded-full transition-all duration-1000"
                  style={{ width: `${pct}%`, background: low ? C.red : C.lime }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11.5px]" style={{ color: C.dim }}>
                <span>Started: {session.startedLabel}</span>
                <span>Ends: {session.endsLabel}</span>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 rounded-2xl p-4" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ border: `2px solid ${C.lime}` }}>
                  <Clock size={16} style={{ color: C.lime }} />
                </div>
                <div>
                  <div className="text-[10.5px] font-semibold tracking-[0.08em]" style={{ color: C.sub }}>ACCOUNT BALANCE</div>
                  <div className="text-[16px] font-bold tabular-nums" style={{ color: C.text }}>{fmtHMS(session.remainingSeconds)}</div>
                  <div className="text-[11px]" style={{ color: C.dim }}>
                    {Math.floor(session.remainingSeconds / 3600)}h {Math.floor((session.remainingSeconds % 3600) / 60)}m {session.remainingSeconds % 60}s
                  </div>
                </div>
              </div>

              <div className="rounded-2xl p-4" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
                <div className="text-[10.5px] font-semibold tracking-[0.08em]" style={{ color: C.sub }}>SESSION STATUS</div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[14px] font-semibold" style={{ color: C.text }}>
                  <span className="motion h-2 w-2 rounded-full" style={{ background: C.lime, animation: "pulseDot 2s ease-in-out infinite" }} />
                  Active
                </div>
                <div className="text-[11.5px]" style={{ color: C.dim }}>Gaming Session</div>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2.5 text-[13px] font-semibold" style={{ color: C.text }}>Quick Actions</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <QuickAction icon={RefreshCw} label="Refresh" />
              <QuickAction icon={LockKeyhole} label="Lock Screen" />
              <QuickAction icon={Flag} label="Report Issue" />
            </div>
          </div>
        </div>
      </div>

      <BottomNav active="home" onNavigate={onNavigate} />
    </div>
  );
}