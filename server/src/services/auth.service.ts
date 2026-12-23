import { Prisma, Role } from "../generated/prisma/client/client";
import { prisma } from "../lib/prisma";
import { hashPassword, verifyPassword } from "../utils/password";
import { signAccessToken } from "../utils/jwt";
import { createSession, StationAdmissionError } from "./session.service";

// Fields safe to ever send to the client. Never spread the raw Prisma
// user object into a response — that's how passwordHash leaks.
const SAFE_USER_SELECT = {
  id: true,
  username: true,
  role: true,
  playtimeSecs: true,
  isActive: true,
  createdAt: true,
} as const;

export class AuthError extends Error {
  constructor(message: string, public statusCode = 401) {
    super(message);
  }
}

/**
 * Admin/staff only: creates a customer (USER) or staff/admin account.
 * (Enforce the "who's allowed to call this" check in the controller/route,
 * not here — this service just does the work.)
 */

//change to the admin services
export async function registerUser(
  username: string,
  plainPassword: string,
  role: Role = "USER"
) {
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    throw new AuthError("Username already taken", 409);
  }

  const passwordHash = await hashPassword(plainPassword);

  try {
    return await prisma.user.create({
      data: { username, passwordHash, role },
      select: SAFE_USER_SELECT,
    });
  } catch (error) {
    // A second registration can claim the name while the password is hashed.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AuthError("Username already taken", 409);
    }
    throw error;
  }
}

/**
 * Logs a user in: verifies credentials, enforces business rules,
 * creates a session, and returns a signed access token.
 *
 * computerId is passed when a Client Launcher PC is logging a customer
 * in — used to enforce "one computer can only have one active user."
 */
export async function login(
  username: string,
  plainPassword: string,
  computerId?: string
) {
  const user = await prisma.user.findUnique({ where: { username } });

  // Deliberately vague error message — don't reveal whether the
  // username or the password was wrong, that helps attackers enumerate
  // valid usernames.
  if (!user) throw new AuthError("Invalid username or password");

  if (!user.isActive) {
    throw new AuthError("This account has been disabled", 403);
  }

  const passwordMatches = await verifyPassword(plainPassword, user.passwordHash);
  if (!passwordMatches) throw new AuthError("Invalid username or password");

  // A USER (customer) session with no computer breaks our own rule that
  // "the session must connect the user with the computer" — it would bill
  // playtime against a session no dashboard view could ever locate. An
  // ADMIN/STAFF logging into the browser dashboard is the opposite case:
  // they're never occupying a café PC, so computerId must NOT be sent.
  if (user.role === "USER" && !computerId) {
    throw new AuthError("A computerId is required to start a play session", 400);
  }
  if (user.role !== "USER" && computerId) {
    throw new AuthError("Admin/staff accounts do not log in from a computer", 400);
  }

  // ADMIN/STAFF have no playtime concept and must always be able to log in
  // regardless of their (irrelevant, always-0) playtimeSecs value.
  if (user.role === "USER" && user.playtimeSecs <= 0) {
    throw new AuthError("No playtime remaining. Please recharge to continue.", 402);
  }

  const session = await createSession(user.id, computerId).catch((error) => {
    if (error instanceof StationAdmissionError) {
      throw new AuthError(error.message, error.statusCode);
    }
    throw error;
  });

  const accessToken = signAccessToken({
    userId: user.id,
    role: user.role,
    sessionId: session.id,
  });

  const { passwordHash: _omit, ...safeUser } = user;
  return { user: safeUser, accessToken };
}
