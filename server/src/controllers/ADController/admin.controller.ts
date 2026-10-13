import { Request, Response } from "express";
import { z } from "zod";
import {
  AdminServiceError,
  createUserAccount,
  endSession,
  getDashboardSummary,
  getUserById,
  listComputers,
  listSessions,
  listUsers,
  setUserStatus,
  updateComputerMode,
  updateUserRole,
} from "../../services/ADService/admin.service";

function getIdParam(req: Request): string {
  const { id } = req.params;
  return Array.isArray(id) ? id[0] : id;
}

function handleAdminError(err: unknown, res: Response, action: string) {
  if (err instanceof AdminServiceError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  console.error(`${action} error:`, err);
  return res.status(500).json({ error: "Internal server error" });
}

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

const usersQuerySchema = z.object({
  ...paginationShape,
  role: z.enum(["ADMIN", "STAFF", "USER"]).optional(),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  search: z.string().max(100).optional(),
});

const sessionsQuerySchema = z.object({
  ...paginationShape,
  activeOnly: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  userId: z.string().uuid().optional(),
  computerId: z.string().uuid().optional(),
});

const computersQuerySchema = z.object({
  ...paginationShape,
  mode: z.enum(["AVAILABLE", "MAINTENANCE", "DISABLED"]).optional(),
});

const userIdSchema = z.string().uuid();

const createUserSchema = z.object({
  username: z.string().trim().min(3).max(32),
  password: z.string().min(8),
  role: z.enum(["ADMIN", "STAFF", "USER"]).optional(),
  isActive: z.boolean().optional(),
});

const userStatusSchema = z.object({
  isActive: z.boolean(),
});

const userRoleSchema = z.object({
  role: z.enum(["ADMIN", "STAFF", "USER"]),
});

const computerModeSchema = z.object({
  mode: z.enum(["AVAILABLE", "MAINTENANCE", "DISABLED"]),
});

export async function dashboardHandler(_req: Request, res: Response) {
  try {
    const summary = await getDashboardSummary();
    return res.status(200).json({ summary });
  } catch (err) {
    return handleAdminError(err, res, "dashboardHandler");
  }
}

export async function listUsersHandler(req: Request, res: Response) {
  const parsed = usersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const result = await listUsers(parsed.data);
    return res.status(200).json(result);
  } catch (err) {
    return handleAdminError(err, res, "listUsersHandler");
  }
}

export async function createUserHandler(req: Request, res: Response) {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const user = await createUserAccount(parsed.data);
    return res.status(201).json({ user });
  } catch (err) {
    return handleAdminError(err, res, "createUserHandler");
  }
}

export async function getUserHandler(req: Request, res: Response) {
  const userId = userIdSchema.safeParse(getIdParam(req));
  if (!userId.success) {
    return res.status(400).json({ error: userId.error.flatten() });
  }

  try {
    const user = await getUserById(userId.data);
    return res.status(200).json({ user });
  } catch (err) {
    return handleAdminError(err, res, "getUserHandler");
  }
}

export async function setUserStatusHandler(req: Request, res: Response) {
  const userId = userIdSchema.safeParse(getIdParam(req));
  if (!userId.success) {
    return res.status(400).json({ error: userId.error.flatten() });
  }
  const parsed = userStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const user = await setUserStatus(userId.data, parsed.data.isActive);
    return res.status(200).json({ user });
  } catch (err) {
    return handleAdminError(err, res, "setUserStatusHandler");
  }
}

export async function updateUserRoleHandler(req: Request, res: Response) {
  const userId = userIdSchema.safeParse(getIdParam(req));
  if (!userId.success) {
    return res.status(400).json({ error: userId.error.flatten() });
  }
  const parsed = userRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const user = await updateUserRole(userId.data, parsed.data.role);
    return res.status(200).json({ user });
  } catch (err) {
    return handleAdminError(err, res, "updateUserRoleHandler");
  }
}

export async function listSessionsHandler(req: Request, res: Response) {
  const parsed = sessionsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const result = await listSessions(parsed.data);
    return res.status(200).json(result);
  } catch (err) {
    return handleAdminError(err, res, "listSessionsHandler");
  }
}

export async function endSessionHandler(req: Request, res: Response) {
  const sessionId = userIdSchema.safeParse(getIdParam(req));
  if (!sessionId.success) {
    return res.status(400).json({ error: sessionId.error.flatten() });
  }

  try {
    const session = await endSession(sessionId.data);
    return res.status(200).json({ session });
  } catch (err) {
    return handleAdminError(err, res, "endSessionHandler");
  }
}

export async function listComputersHandler(req: Request, res: Response) {
  const parsed = computersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const result = await listComputers(parsed.data);
    return res.status(200).json(result);
  } catch (err) {
    return handleAdminError(err, res, "listComputersHandler");
  }
}

export async function updateComputerModeHandler(req: Request, res: Response) {
  const computerId = userIdSchema.safeParse(getIdParam(req));
  if (!computerId.success) {
    return res.status(400).json({ error: computerId.error.flatten() });
  }
  const parsed = computerModeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const computer = await updateComputerMode(computerId.data, parsed.data.mode);
    return res.status(200).json({ computer });
  } catch (err) {
    return handleAdminError(err, res, "updateComputerModeHandler");
  }
}
