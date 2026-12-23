import crypto from "crypto";
import type { Prisma } from "../generated/prisma/client/client";
import { deriveStatus, lockComputer } from "./computer.service";
import { SessionEndReason } from "../generated/prisma/client/client";
import { prisma } from "../lib/prisma";
import { remainingPlaytime } from "../utils/playtime";

const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24h absolute session lifetime (safety net)

export class StationAdmissionError extends Error {
  constructor(message: string, public statusCode = 409) {
    super(message);
  }
}

async function checkStation(tx: Prisma.TransactionClient, computerId: string) {
  // Hold the station lock until the session is committed. The next login
  // checks occupancy in a separate read after acquiring the same lock.
  const station = await lockComputer(tx, computerId);
  if (!station) throw new StationAdmissionError("Computer not registered", 404);

  const now = new Date();
  const occupied = await tx.session.findFirst({
    where: { computerId, endedAt: null, expiresAt: { gt: now } },
    select: { id: true },
  });
  const status = deriveStatus({ ...station, hasActiveSession: !!occupied }, now);
  switch (status) {
    case "AVAILABLE": return;
    case "IN_USE": throw new StationAdmissionError("This computer is already in use");
    case "OFFLINE": throw new StationAdmissionError("This computer is offline");
    case "MAINTENANCE": throw new StationAdmissionError("This computer is under maintenance");
    case "DISABLED": throw new StationAdmissionError("This computer is disabled");
  }
}

export async function createSession(userId: string, computerId?: string) {
  const token = crypto.randomBytes(32).toString("hex");

  return prisma.$transaction(async (tx) => {
    if (computerId) await checkStation(tx, computerId);
    // End any existing active session for this user first — one active
    // session per user, enforced here rather than at the DB level, since
    // "only one row where endedAt IS NULL" isn't expressible as a simple
    // unique constraint.
    const existing = await tx.session.findFirst({
      where: { userId, endedAt: null },
    });

    if (existing) {
      await endSessionInternal(tx, existing, "SUPERSEDED_BY_NEW_LOGIN");
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + SESSION_TTL_MS);
    return tx.session.create({
      data: { userId, computerId, token, startedAt, expiresAt },
    });
  }, { isolationLevel: "ReadCommitted" });
}

/**
 * A session is valid if it exists, hasn't been ended, and hasn't blown past
 * its absolute 24h cap. Note this does NOT check playtime remaining — that's
 * the sweep job's responsibility (see session-sweep.job.ts), not something
 * checked on every single authenticated request, since it requires an extra
 * User lookup and would add latency to every API call for no benefit — the
 * sweep job already guarantees playtime-expired sessions get endedAt set
 * within one sweep interval.
 */
export async function isSessionValid(sessionId: string): Promise<boolean> {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) return false;
  if (session.endedAt !== null) return false;
  if (session.expiresAt < new Date()) return false;
  return true;
}

/**
 * The core billing operation. Deducts only ACTUAL elapsed time from the
 * user's balance, capped at what they had — this is what makes "logout
 * early preserves remaining time" and "recharging mid-session" both work
 * correctly with zero special-case code, per our design discussion.
 *
 * Wrapped in a transaction: reading playtimeSecs, computing the deduction,
 * and writing both the User and Session rows must happen atomically, or a
 * concurrent request (e.g. the sweep job and a manual admin-end racing)
 * could double-deduct.
 */
export async function endSession(sessionId: string, reason: SessionEndReason) {
  return prisma.$transaction(async (tx) => {
    const session = await tx.session.findUnique({ where: { id: sessionId } });
    if (!session) return null;
    if (session.endedAt !== null) return session; // already ended — no-op, not an error

    return endSessionInternal(tx, session, reason);
  });
}

// Shared by createSession's supersede path and the public endSession —
// keeps the billing math in exactly one place.
async function endSessionInternal(
  tx: Prisma.TransactionClient,
  session: { id: string; userId: string; startedAt: Date },
  reason: SessionEndReason
) {
  const user = await tx.user.findUniqueOrThrow({ where: { id: session.userId } });

  const elapsedSeconds = Math.floor((Date.now() - session.startedAt.getTime()) / 1000);
  // Staff sessions authenticate the dashboard and never consume playtime.
  const deduction = user.role === "USER" ? Math.min(elapsedSeconds, user.playtimeSecs) : 0;

  // Only write a ledger entry if time was actually consumed — a session
  // ended at literally zero elapsed seconds (e.g. instant supersede) has
  // nothing meaningful to record.
  if (deduction > 0) {
    await tx.user.update({
      where: { id: user.id },
      data: { playtimeSecs: user.playtimeSecs - deduction },
    });

    await tx.playtimeTransaction.create({
      data: {
        userId: user.id,
        amountSeconds: -deduction, // negative: this is consumption, not a charge
        type: "CONSUMPTION",
        sessionId: session.id,
        // processedById intentionally omitted (null) — this is written
        // automatically by the system, not a staff action.
      },
    });
  }

  return tx.session.update({
    where: { id: session.id },
    data: { endedAt: new Date(), endReason: reason },
  });
}

/** Used by the admin dashboard's "force end session" button. */
export async function endActiveSessionForUser(userId: string, reason: SessionEndReason) {
  const session = await prisma.session.findFirst({ where: { userId, endedAt: null } });
  if (!session) return null;
  return endSession(session.id, reason);
}

/**
 * Live remaining-time calculation. Deliberately NOT stored anywhere — it's
 * always computed fresh from (current playtimeSecs) - (elapsed since start),
 * so a mid-session recharge (playtimeSecs increases) is reflected instantly
 * on the next read with no extra logic needed.
 */
export async function getRemainingSeconds(sessionId: string): Promise<number | null> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { user: { select: { playtimeSecs: true } } },
  });
  if (!session || session.endedAt !== null) return null;

  return remainingPlaytime(session.user.playtimeSecs, session.startedAt);
}
