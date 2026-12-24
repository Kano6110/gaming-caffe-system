// Balances include the current session until it ends. Read the latest balance
// each time so a recharge takes effect without restarting the session.
export function remainingPlaytime(
  playtimeSecs: number,
  session: { startedAt: Date; expiresAt: Date },
  now = Date.now()
) {
  const cutoff = Math.min(now, session.expiresAt.getTime());
  const elapsed = Math.max(0, Math.floor((cutoff - session.startedAt.getTime()) / 1000));
  return Math.max(0, playtimeSecs - elapsed);
}
