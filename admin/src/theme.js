// Same tokens as the launcher, so both apps look like one product.
export const C = {
  bg: "#0A0E14",
  side: "#0C1017",
  panel: "#10141C",
  panelAlt: "#0D1118",
  border: "#1E2430",
  lime: "#A6FF3A",
  red: "#FF4757",
  blue: "#4CC9F0",
  amber: "#FFB020",
  text: "#F5F6FA",
  sub: "#8B93A7",
  dim: "#525A6B",
};

export const STATUS = {
  IN_USE: { label: "In use", color: C.blue },
  AVAILABLE: { label: "Available", color: C.lime },
  OFFLINE: { label: "Offline", color: "#7C8497" },
  MAINTENANCE: { label: "Maintenance", color: C.amber },
  DISABLED: { label: "Disabled", color: C.red },
};

export function fmtTime(totalSecs) {
  const s = Math.max(0, Math.floor(totalSecs));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}
