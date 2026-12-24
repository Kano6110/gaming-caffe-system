import { prisma } from "../lib/prisma";
import { lockAccount, endSessionInternal } from "./session.service";
import { remainingPlaytime } from "../utils/playtime";

export class PlaytimeError extends Error {
  constructor(message: string, public statusCode = 400) {
    super(message);
  }
}

export async function correctPlaytime(userId: string, minutes: number, reason: string, processedById: string) {
  const amountSeconds = minutes * 60;
  return prisma.$transaction(async tx => {
    await lockAccount(tx, userId);
    const user = await tx.user.findFirst({
      where: { id: userId, role: "USER" },
      select: { playtimeSecs: true },
    });
    if (!user) throw new PlaytimeError("Customer not found", 404);

    const session = await tx.session.findFirst({ where: { userId, endedAt: null } });
    const now = Date.now();
    const available = session ? remainingPlaytime(user.playtimeSecs, session, now) : user.playtimeSecs;
    if (available + amountSeconds < 0) {
      throw new PlaytimeError("Correction exceeds remaining playtime. Refresh the balance and try again.", 409);
    }
    // Settle expired play first so a credit is not consumed by overdue time.
    const expired = session && (available === 0 || session.expiresAt.getTime() <= now);
    if (expired) await endSessionInternal(tx, session, "TIME_EXPIRED");
    await tx.user.update({
      where: { id: userId }, data: { playtimeSecs: { increment: amountSeconds } }, select: { id: true },
    });
    const transaction = await tx.playtimeTransaction.create({
      data: { userId, amountSeconds, reason, processedById, type: "ADMIN_ADJUSTMENT" },
    });
    if (session && !expired && amountSeconds < 0) {
      // Recheck the clock and end only if the corrected balance is exhausted.
      await endSessionInternal(tx, session, "TIME_EXPIRED");
    }
    return { transaction };
  }, { isolationLevel: "ReadCommitted" });
}

/**
 * Staff charges a customer playtime. Writes a CHARGE transaction AND
 * updates User.playtimeSecs in the same DB transaction — these two facts
 * (the ledger entry, and the cached current balance) must never be allowed
 * to drift apart, so they're never written independently.
 */
export async function chargeUser(
  userId: string,
  amountSeconds: number,
  processedById: string
) {
  if (amountSeconds <= 0) {
    throw new PlaytimeError("Charge amount must be a positive number of seconds");
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new PlaytimeError("User not found", 404);
    }
    if (user.role !== "USER") {
      throw new PlaytimeError("Only customer (USER) accounts can be charged playtime", 400);
    }

    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: { playtimeSecs: { increment: amountSeconds } },
      select: { id: true, username: true, playtimeSecs: true },
    });

    const transaction = await tx.playtimeTransaction.create({
      data: {
        userId,
        amountSeconds,
        type: "CHARGE",
        processedById,
      },
    });

    return { user: updatedUser, transaction };
  });
}

/**
 * List a user's transaction history — the actual audit trail this whole
 * model exists for. Paginated, since this grows unbounded over the
 * customer's lifetime.
 */
export async function getUserTransactions(
  userId: string,
  page: number,
  pageSize: number
) {
  const where = { userId, user: { role: "USER" as const } };
  const [transactions, total] = await prisma.$transaction([
    prisma.playtimeTransaction.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        processedBy: { select: { id: true, username: true } },
        session: { select: { id: true, computerId: true } },
      },
    }),
    prisma.playtimeTransaction.count({ where }),
  ], { isolationLevel: "RepeatableRead" });

  return {
    transactions,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}
