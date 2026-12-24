import crypto from "crypto";
import type { Prisma } from "../generated/prisma/client/client";
import { deriveStatus, lockComputer } from "./computer.service";
import { SessionEndReason } from "../generated/prisma/client/client";
import { prisma } from "../lib/prisma";
import { remainingPlaytime } from "../utils/playtime";
import { sessionFields } from "../utils/session-fields";

import { SESSION_LIFETIME_SECONDS } from "../utils/session-lifetime";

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

// Charge increments take a conflicting row lock automatically. Read the session
// after acquiring this lock so a waiting request sees any completed settlement.
export async function lockAccount(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR NO KEY UPDATE`;
}

export async function createSession(userId: string, computerId?: string) {
  const token = crypto.randomBytes(32).toString("hex");

  const created = await prisma.$transaction(async (tx) => {
    if (computerId) await checkStation(tx, computerId);
    await lockAccount(tx, userId);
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

    if (computerId) {
      const account = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { playtimeSecs: true } });
      if (account.playtimeSecs <= 0) return null;
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + SESSION_LIFETIME_SECONDS * 1000);
    return tx.session.create({
      data: { userId, computerId, token, startedAt, expiresAt },
    });
  }, { isolationLevel: "ReadCommitted" });
  // Commit any final deduction on the previous session before rejecting login.
  if (!created) throw new StationAdmissionError("No playtime remaining. Please recharge to continue.", 402);
  return created;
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
  if (session.expiresAt.getTime() <= Date.now()) return false;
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
export async function endSession(sessionId: string, reason: SessionEndReason, customerOnly = false) {
  return prisma.$transaction(async (tx) => {
    const owner = await tx.session.findUnique({ where: { id: sessionId }, select: { userId: true } });
    if (!owner) return null;
    await lockAccount(tx, owner.userId);
    const session = await tx.session.findUnique({
      where: { id: sessionId, ...(customerOnly && { user: { role: "USER" } }) },
      select: sessionFields,
    });
    if (!session) return null;
    if (session.endedAt !== null) return session; // already ended — no-op, not an error

    return endSessionInternal(tx, session, reason);
  }, { isolationLevel: "ReadCommitted" });
}

// Shared by createSession's supersede path and the public endSession —
// keeps the billing math in exactly one place.
// Caller must hold the account lock and use a session read under that lock.
export async function endSessionInternal(
  tx: Prisma.TransactionClient,
  session: { id: string; userId: string; startedAt: Date; expiresAt: Date },
  reason: SessionEndReason
) {
  const user = await tx.user.findUniqueOrThrow({ where: { id: session.userId } });

  const now = Date.now();
  const expired = user.role === "USER" && session.expiresAt.getTime() <= now;
  const endedAt = expired ? session.expiresAt : new Date(now);
  const remaining = remainingPlaytime(user.playtimeSecs, session, now);
  // A recharge can commit between the sweep's initial scan and the lock.
  if (expired) reason = "TIME_EXPIRED";
  else if (reason === "TIME_EXPIRED" && (user.role !== "USER" || remaining > 0)) return null;
  // Staff sessions authenticate the dashboard and never consume playtime.
  const deduction = user.role === "USER" ? user.playtimeSecs - remaining : 0;

  // Only write a ledger entry if time was actually consumed — a session
  // ended at literally zero elapsed seconds (e.g. instant supersede) has
  // nothing meaningful to record.
  if (deduction > 0) {
    await tx.user.update({
      where: { id: user.id },
      data: { playtimeSecs: { decrement: deduction } },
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
    data: { endedAt, endReason: reason },
    select: sessionFields,
  });
}

/** Used by the admin dashboard's "force end session" button. */
export async function endActiveSessionForUser(userId: string, reason: SessionEndReason, customerOnly = false) {
  const session = await prisma.session.findFirst({ where: { userId, endedAt: null }, select: { id: true } });
  if (!session) return null;
  return endSession(session.id, reason, customerOnly);
}

/**
 * Live remaining-time calculation. Deliberately NOT stored anywhere — it's
 * always computed fresh from (current playtimeSecs) - (elapsed since start),
 * so a mid-session recharge (playtimeSecs increases) is reflected instantly
 * on the next read with no extra logic needed.
 */
export async function getRemainingSeconds(sessionId: string): Promise<number | null> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId, user: { role: "USER" } },
    select: { startedAt: true, endedAt: true, expiresAt: true, user: { select: { playtimeSecs: true } } },
  });
  const now = Date.now();
  if (!session || session.endedAt !== null || session.expiresAt.getTime() <= now) return null;

  return remainingPlaytime(session.user.playtimeSecs, session, now);
}
