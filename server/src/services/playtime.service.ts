import { prisma } from "../lib/prisma";

export class PlaytimeError extends Error {
  constructor(message: string, public statusCode = 400) {
    super(message);
  }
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
  const [transactions, total] = await Promise.all([
    prisma.playtimeTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        processedBy: { select: { id: true, username: true } },
        session: { select: { id: true, computerId: true } },
      },
    }),
    prisma.playtimeTransaction.count({ where: { userId } }),
  ]);

  return {
    transactions,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}