export function fmtHMS(seconds) {
  const c = Math.max(0, Math.floor(seconds));
  return [Math.floor(c / 3600), Math.floor((c % 3600) / 60), c % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
