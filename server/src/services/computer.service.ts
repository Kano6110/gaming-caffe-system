import { ComputerMode, Prisma } from "../generated/prisma/client/client";
import { sessionFields } from "../utils/session-fields";
import { prisma } from "../lib/prisma";

interface RegisterInput {
  machineId: string;
  ipAddress: string;
  name?: string; // only used as a default on first creation, never on update
}

interface HeartbeatInput {
  machineId: string;
  ipAddress: string;
}

interface UpdateComputerInput {
  name?: string;
  mode?: ComputerMode;
}

// A named error class, same pattern as AuthError in auth.service.ts.
// This lets the controller distinguish "client sent a heartbeat for a
// machine that was never registered" (404) from a genuine server crash (500).
export class ComputerNotFoundError extends Error {
  constructor(machineId: string) {
    super(`No computer registered with machineId "${machineId}"`);
  }
}

// A heartbeat older than this is considered stale — the PC is reported as
// OFFLINE even though its row still exists. Tune this relative to how often
// the Launcher actually sends heartbeats (e.g. 2-3x the heartbeat interval,
// so a single dropped packet doesn't flip a PC's status incorrectly).
const HEARTBEAT_STALE_MS = 60_000; // 60 seconds

// Use one timestamp per request for the heartbeat and session cutoffs.
export function computerFilters(now: Date) {
  const online = { lastHeartbeat: { gt: new Date(now.getTime() - HEARTBEAT_STALE_MS) } };
  const active = { endedAt: null, expiresAt: { gt: now } };
  return {
    online,
    available: { ...online, mode: "AVAILABLE", sessions: { none: active } },
    include: {
      sessions: { where: active, select: sessionFields, take: 1, orderBy: { startedAt: "desc" } },
      _count: { select: { sessions: { where: { endedAt: null } } } },
    },
  } as const;
}

export type DerivedStatus =
  | "MAINTENANCE"
  | "DISABLED"
  | "OFFLINE"
  | "IN_USE"
  | "AVAILABLE";

/**
 * The single source of truth for the status-precedence table we designed:
 * mode short-circuits everything, then heartbeat recency, then session
 * presence. Every endpoint that returns a computer's status MUST call this
 * — never re-derive it inline — so REST responses and (later) Socket.IO
 * broadcasts can never drift apart.
 */
export function deriveStatus(computer: {
  mode: ComputerMode;
  lastHeartbeat: Date | null;
  hasActiveSession: boolean;
}, now = new Date()): DerivedStatus {
  if (computer.mode === "MAINTENANCE") return "MAINTENANCE";
  if (computer.mode === "DISABLED") return "DISABLED";

  if (!isOnline(computer.lastHeartbeat, now)) return "OFFLINE";
  return computer.hasActiveSession ? "IN_USE" : "AVAILABLE";
}

function isOnline(heartbeat: Date | null, now: Date) {
  return heartbeat !== null && now.getTime() - heartbeat.getTime() < HEARTBEAT_STALE_MS;
}

// Login and removal take the same row lock before reading occupancy.
export async function lockComputer(tx: Prisma.TransactionClient, id: string) {
  const [station] = await tx.$queryRaw<{ mode: ComputerMode; lastHeartbeat: Date | null }[]>`
    SELECT mode::text AS mode, "lastHeartbeat" FROM computers
    WHERE id = ${id} FOR UPDATE
  `;
  return station;
}

export function toComputerWithStatus<
  T extends { mode: ComputerMode; lastHeartbeat: Date | null; sessions: unknown[]; _count?: { sessions: number } }
>(computer: T, now: Date) {
  const { sessions, _count, ...rest } = computer;
  const hasActiveSession = sessions.length > 0;
  return {
    ...rest,
    hasOpenSession: (_count?.sessions ?? sessions.length) > 0,
    isOnline: isOnline(computer.lastHeartbeat, now),
    status: deriveStatus({
      mode: computer.mode,
      lastHeartbeat: computer.lastHeartbeat,
      hasActiveSession,
    }, now),
    currentSession: hasActiveSession ? sessions[0] : null,
  };
}

export async function listComputers() {
  const now = new Date();
  const computers = await prisma.computer.findMany({
    include: computerFilters(now).include,
    orderBy: { name: "asc" },
  });
  return computers.map(computer => toComputerWithStatus(computer, now));
}

export async function getComputerById(id: string) {
  const now = new Date();
  const computer = await prisma.computer.findUnique({
    where: { id },
    include: computerFilters(now).include,
  });
  if (!computer) return null;
  return toComputerWithStatus(computer, now);
}

/**
 * Admin-only edit. Only `name` and `mode` are accepted — this is the
 * enforcement point for "Launcher can never rename or change mode itself."
 * Nothing here touches ipAddress or lastHeartbeat; those remain exclusively
 * Launcher-owned via register/heartbeat.
 */
export async function updateComputer(id: string, input: UpdateComputerInput) {
  try {
    return await prisma.computer.update({
      where: { id },
      data: input,
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2025"
    ) {
      throw new ComputerNotFoundError(id);
    }
    throw err;
  }
}

/**
 * Deleting a computer relies on the schema's onDelete: SetNull on
 * Session.computerId — historical sessions survive with computerId set to
 * null, preserving revenue/usage reports. This function does nothing extra
 * to enforce that; it's guaranteed at the database level by the migration.
 */
export class ComputerRemovalError extends Error {}

export async function deleteComputer(id: string) {
  await prisma.$transaction(async (tx) => {
    const station = await lockComputer(tx, id);
    if (!station) throw new ComputerNotFoundError(id);
    if (isOnline(station.lastHeartbeat, new Date())) {
      throw new ComputerRemovalError("Computer is online. Stop the launcher and wait for it to go offline.");
    }
    // Keep even an expired session linked until its billing is finalized.
    const open = await tx.session.findFirst({
      where: { computerId: id, endedAt: null },
      select: { id: true },
    });
    if (open) throw new ComputerRemovalError("This computer still has an open session.");
    await tx.computer.delete({ where: { id } });
  }, { isolationLevel: "ReadCommitted" });
}

/**
 * Idempotent registration: a Launcher calling this repeatedly (e.g. every
 * app restart) should never create duplicate rows for the same physical
 * machine. Upsert keyed on `machineId` — the durable identity the Launcher
 * generated and persisted locally at first install.
 *
 * `name` is intentionally excluded from the update branch: once a computer
 * exists, only an admin (via PATCH /computers/:id) may rename it. See the
 * design discussion — this prevents a re-registering Launcher from silently
 * stomping a label staff already set.
 */
export async function registerComputer(input: RegisterInput) {
  const { machineId, ipAddress, name } = input;

  return prisma.computer.upsert({
    where: { machineId },
    update: {
      ipAddress,
      lastHeartbeat: new Date(), // registering counts as a heartbeat too
    },
    create: {
      machineId,
      ipAddress,
      name: name ?? machineId, // fallback so `name` is never empty on first creation
      lastHeartbeat: new Date(),
    },
  });
}

/**
 * Heartbeat deliberately uses `.update()`, not `.upsert()` — unlike register,
 * a heartbeat for an unknown machineId is treated as a client error, not
 * "create it for me." This forces a Launcher that's out of sync (e.g. DB was
 * reset) to go back through /register explicitly, rather than heartbeat
 * silently recreating rows with no `name` context behind the scenes.
 *
 * `mode` is NEVER touched here — same rule as `name` in register. Heartbeat
 * fires every few seconds; if it could reset MAINTENANCE, an admin's flag
 * would get wiped almost immediately after being set.
 */
export async function heartbeatComputer(input: HeartbeatInput) {
  const { machineId, ipAddress } = input;

  try {
    return await prisma.computer.update({
      where: { machineId },
      data: {
        ipAddress,
        lastHeartbeat: new Date(),
      },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2025"
    ) {
      throw new ComputerNotFoundError(machineId);
    }
    throw err;
  }
}
