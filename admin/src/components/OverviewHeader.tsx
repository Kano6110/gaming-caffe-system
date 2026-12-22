import React, { useEffect, useState } from "react";
import { CalendarDays, UserRound } from "lucide-react";
import { PageHeader } from "./ui";

const date = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });
const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

export default function OverviewHeader({ username }: { username?: string }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <PageHeader
      title="Overview"
      sub={username ? "Live station and session activity" : "Demo | Read-only sample data"}
      right={
        <div className="flex items-center gap-4 text-sm text-slate-300">
          <time className="flex items-center gap-2" dateTime={now.toISOString()}>
            <CalendarDays size={16} className="text-violet-300" />
            {date.format(now)}
            <span className="font-semibold tabular-nums text-white">{time.format(now)}</span>
          </time>
          <span className="flex items-center gap-2 rounded-full bg-violet-500/15 px-3 py-1.5 font-semibold text-violet-200">
            <UserRound size={15} /> {username ?? "Demo"}
          </span>
        </div>
      }
    />
  );
}
