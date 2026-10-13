import {
  Prisma,
  Role,
  SessionEndReason,
  type ComputerMode,
} from "../../generated/prisma/client/client";
import { prisma } from "../../lib/prisma";
import { hashPassword } from "../../utils/password";
import { deriveStatus } from "../computer.service";
import { endSession as endUserSessionById, endActiveSessionForUser } from "../session.service";

export class AdminServiceError extends Error {
  constructor(message: string, public statusCode = 400) {
    super(message);
  }
}

const SAFE_USER_SELECT = {
  id: true,
  username: true,
  role: true,
  playtimeSecs: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type DashboardSummary = {
  totalUsers: number;
  activeUsers: number;
  staffUsers: number;
  activeSessions: number;
  onlineComputers: number;
  availableComputers: number;
  totalPlaytimeSeconds: number;
};

export type AdminUserFilter = {
  page?: number;
  pageSize?: number;
  role?: Role;
  isActive?: boolean;
  search?: string;
};

export type AdminSessionFilter = {
  page?: number;
  pageSize?: number;
  activeOnly?: boolean;
  userId?: string;
  computerId?: string;
};

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [
    totalUsers,
    activeUsers,
    staffUsers,
    activeSessions,
    onlineComputers,
    availableComputers,
    totalPlaytime,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.user.count({ where: { role: { in: ["ADMIN", "STAFF"] } } }),
    prisma.session.count({ where: { endedAt: null } }),
    prisma.computer.count({
      where: {
        lastHeartbeat: {
          gte: new Date(Date.now() - 60_000),
        },
      },
    }),
    prisma.computer.count({ where: { mode: "AVAILABLE" } }),
    prisma.user.aggregate({
      _sum: {
        playtimeSecs: true,
      },
    }),
  ]);

  return {
    totalUsers,
    activeUsers,
    staffUsers,
    activeSessions,
    onlineComputers,
    availableComputers,
    totalPlaytimeSeconds: totalPlaytime._sum.playtimeSecs ?? 0,
  };
}

export async function listUsers(options: AdminUserFilter = {}) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));

  const where: Prisma.UserWhereInput = {};

  if (options.role) {
    where.role = options.role;
  }

  if (typeof options.isActive === "boolean") {
    where.isActive = options.isActive;
  }

  if (options.search && options.search.trim()) {
    const search = options.search.trim();
    where.OR = [
      { username: { contains: search, mode: "insensitive" } },
      { id: { contains: search, mode: "insensitive" } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: SAFE_USER_SELECT,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getUserById(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...SAFE_USER_SELECT,
      sessions: {
        orderBy: { startedAt: "desc" },
        take: 5,
        select: {
          id: true,
          startedAt: true,
          endedAt: true,
          endReason: true,
          computerId: true,
        },
      },
      playtimeTransactions: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          amountSeconds: true,
          type: true,
          createdAt: true,
        },
      },
    },
  });

  if (!user) {
    throw new AdminServiceError("User not found", 404);
  }

  return user;
}

export async function createUserAccount(input: {
  username: string;
  password: string;
  role?: Role;
  isActive?: boolean;
}) {
  const username = input.username.trim();

  if (!username) {
    throw new AdminServiceError("Username is required", 400);
  }

  if (username.length < 3 || username.length > 32) {
    throw new AdminServiceError("Username must be between 3 and 32 characters", 400);
  }

  if (input.password.length < 8) {
    throw new AdminServiceError("Password must be at least 8 characters long", 400);
  }

  const role = input.role ?? "USER";
  const isActive = input.isActive ?? true;

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    throw new AdminServiceError("Username already taken", 409);
  }

  const passwordHash = await hashPassword(input.password);

  return prisma.user.create({
    data: {
      username,
      passwordHash,
      role,
      isActive,
    },
    select: SAFE_USER_SELECT,
  });
}

export async function setUserStatus(userId: string, isActive: boolean) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AdminServiceError("User not found", 404);
  }

  if (!isActive) {
    await endActiveSessionForUser(userId, "ADMIN_ENDED");
  }

  return prisma.user.update({
    where: { id: userId },
    data: { isActive },
    select: SAFE_USER_SELECT,
  });
}

export async function updateUserRole(userId: string, role: Role) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AdminServiceError("User not found", 404);
  }

  return prisma.user.update({
    where: { id: userId },
    data: { role },
    select: SAFE_USER_SELECT,
  });
}

export async function listSessions(options: AdminSessionFilter = {}) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));

  const where: Prisma.SessionWhereInput = {};

  if (options.activeOnly) {
    where.endedAt = null;
  }

  if (options.userId) {
    where.userId = options.userId;
  }

  if (options.computerId) {
    where.computerId = options.computerId;
  }

  const [sessions, total] = await Promise.all([
    prisma.session.findMany({
      where,
      orderBy: { startedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            role: true,
          },
        },
        computer: {
          select: {
            id: true,
            name: true,
            machineId: true,
          },
        },
      },
    }),
    prisma.session.count({ where }),
  ]);

  return {
    sessions,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function endSession(sessionId: string, reason: SessionEndReason = "ADMIN_ENDED") {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new AdminServiceError("Session not found", 404);
  }

  return endUserSessionById(sessionId, reason);
}

export async function listComputers(options: {
  page?: number;
  pageSize?: number;
  mode?: ComputerMode;
} = {}) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));

  const where: Prisma.ComputerWhereInput = {};

  if (options.mode) {
    where.mode = options.mode;
  }

  const [computers, total] = await Promise.all([
    prisma.computer.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        sessions: {
          where: { endedAt: null },
          take: 1,
          orderBy: { startedAt: "desc" },
        },
      },
    }),
    prisma.computer.count({ where }),
  ]);

  const items = computers.map((computer) => {
    const hasActiveSession = computer.sessions.length > 0;

    return {
      ...computer,
      status: deriveStatus({
        mode: computer.mode,
        lastHeartbeat: computer.lastHeartbeat,
        hasActiveSession,
      }),
      activeSession: hasActiveSession ? computer.sessions[0] : null,
    };
  });

  return {
    computers: items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function updateComputerMode(computerId: string, mode: ComputerMode) {
  const computer = await prisma.computer.findUnique({ where: { id: computerId } });
  if (!computer) {
    throw new AdminServiceError("Computer not found", 404);
  }

  return prisma.computer.update({
    where: { id: computerId },
    data: { mode },
  });
}
