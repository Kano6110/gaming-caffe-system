const computers = [
  "IN_USE", "AVAILABLE", "IN_USE", "OFFLINE", "AVAILABLE", "MAINTENANCE",
  "AVAILABLE", "IN_USE", "DISABLED", "AVAILABLE", "IN_USE", "AVAILABLE",
].map((status, index) => ({
  id: index + 1,
  name: `PC-${String(index + 1).padStart(2, "0")}`,
  status,
  isOnline: status !== "OFFLINE" && status !== "DISABLED",
}));

function session(id, username, minutes) {
  return { id, user: { username }, computer: computers[id - 1], remainingSeconds: minutes * 60 };
}

export const demoOverview = {
  computers,
  sessions: [
    session(1, "Nova", 75),
    session(3, "Pixel", 6),
    session(8, "Luna", 4),
    session(11, "Atlas", 115),
  ],
};
