// Balances include the current session until it ends. Read the latest balance
// each time so a recharge takes effect without restarting the session.
export function remainingPlaytime(playtimeSecs: number, startedAt: Date, now = Date.now()) {
  const elapsed = Math.max(0, Math.floor((now - startedAt.getTime()) / 1000));
  return Math.max(0, playtimeSecs - elapsed);
}
