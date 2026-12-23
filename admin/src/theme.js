export const C = {
  bg: "#0F172A",
  side: "#0B1120",
  panel: "#1E293B",
  panelAlt: "#152035",
  border: "#334155",
  accent: "#C4B5FD",
  primary: "#7C3AED",
  green: "#4ADE80",
  red: "#FB7185",
  blue: "#60A5FA",
  amber: "#FFB020",
  text: "#F5F6FA",
  sub: "#A9B8CE",
  dim: "#525A6B",
};

export const STATUS = {
  IN_USE: { label: "In use", color: C.blue },
  AVAILABLE: { label: "Available", color: C.green },
  OFFLINE: { label: "Offline", color: "#94A3B8" },
  MAINTENANCE: { label: "Maintenance", color: C.amber },
  DISABLED: { label: "Disabled", color: C.red },
};

export function stationStatus(computer) {
  if (computer.status === "MAINTENANCE" && computer.currentSession) {
    return { label: "Maintenance after session", color: C.amber };
  }
  return STATUS[computer.status] ?? STATUS.OFFLINE;
}

export function playtimeLevel(seconds) {
  if (!Number.isFinite(seconds)) return { label: "Unavailable", color: C.sub, low: false };
  if (seconds <= 300) return { label: "Critical", color: C.red, low: true };
  if (seconds <= 600) return { label: "Warning", color: C.amber, low: true };
  return { label: "Normal", color: C.green, low: false };
}

export function fmtTime(totalSecs) {
  if (!Number.isFinite(totalSecs)) return "—";
  const s = Math.max(0, Math.floor(totalSecs));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}
