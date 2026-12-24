import type { Prisma } from "../generated/prisma/client/client";
import { prisma } from "../lib/prisma";
import { remainingPlaytime } from "../utils/playtime";
import { hashPassword } from "../utils/password";

export function renameCustomer(id: string, username: string) {
  return prisma.user.updateMany({ where: { id, role: "USER" }, data: { username } });
}

export async function resetCustomerPassword(id: string, password: string) {
  const passwordHash = await hashPassword(password);
  return prisma.user.updateMany({ where: { id, role: "USER" }, data: { passwordHash } });
}

type CustomerQuery = {
  page: number;
  pageSize: number;
  search: string;
  isActive?: boolean;
};

export async function listCustomers({ page, pageSize, search, isActive }: CustomerQuery) {
  const where: Prisma.UserWhereInput = { role: "USER" };
  if (isActive !== undefined) where.isActive = isActive;
  if (search) {
    // Treat SQL pattern characters in customer names as literal text.
    const contains = search.replace(/[\\%_]/g, "\\$&");
    where.OR = [
      { username: { contains, mode: "insensitive" } },
      { id: { contains, mode: "insensitive" } },
    ];
  }

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true, username: true, isActive: true, playtimeSecs: true,
        sessions: {
          where: { endedAt: null },
          orderBy: { startedAt: "desc" },
          take: 1,
          select: { startedAt: true, expiresAt: true },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  const now = Date.now();
  const customers = rows.map(({ sessions, playtimeSecs, ...customer }) => ({
    ...customer,
    remainingSeconds: sessions.length
      ? remainingPlaytime(playtimeSecs, sessions[0], now)
      : playtimeSecs,
  }));
  return { customers, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
}

export async function getCustomer(id: string) {
  const row = await prisma.user.findFirst({
    where: { id, role: "USER" },
    select: {
      id: true, username: true, isActive: true, createdAt: true, playtimeSecs: true,
      sessions: {
        where: { endedAt: null },
        orderBy: { startedAt: "desc" },
        take: 1,
        select: { startedAt: true, expiresAt: true, computer: { select: { name: true } } },
      },
      playtimeTransactions: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 5,
        select: { id: true, type: true, amountSeconds: true, createdAt: true, reason: true,
          processedBy: { select: { username: true } } },
      },
    },
  });
  if (!row) return null;

  const sessions = await prisma.session.findMany({
    where: { userId: id, endedAt: { not: null } },
    orderBy: [{ endedAt: "desc" }, { id: "desc" }],
    take: 5,
    select: {
      id: true, startedAt: true, endedAt: true, endReason: true,
      computer: { select: { name: true } },
    },
  });
  // Until the sweep posts consumption, expired play still affects the balance.
  const unsettled = row.sessions[0];
  const now = Date.now();
  return {
    id: row.id,
    username: row.username,
    isActive: row.isActive,
    createdAt: row.createdAt,
    remainingSeconds: unsettled
      ? remainingPlaytime(row.playtimeSecs, unsettled, now)
      : row.playtimeSecs,
    currentSession: unsettled && unsettled.expiresAt.getTime() > now ? unsettled : null,
    sessions,
    transactions: row.playtimeTransactions,
  };
}
