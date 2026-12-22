// Run from server/: node --require tsx/cjs --test tests/session-roles.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");

// Substitute the database module before loading the services in this test process.
const prisma = {};
const db = require.resolve("../src/lib/prisma.ts");
require.cache[db] = { loaded: true, exports: { prisma } };
const { createSession, endSession, isSessionValid } = require("../src/services/session.service.ts");
const { sweepExpiredSessions } = require("../src/utils/session.sweep.job.ts");

function setup(role, playtimeSecs) {
  const user = { id: "account", role, username: "sample", playtimeSecs };
  const session = {
    id: "original", userId: user.id, user, endedAt: null,
    startedAt: new Date(Date.now() - 60000),
    expiresAt: new Date(Date.now() + 60000),
  };
  const balances = [];
  const ledger = [];
  prisma.$transaction = (run) => run(prisma);
  prisma.session = {
    findMany: async ({ where }) =>
      where.endedAt === session.endedAt && (!where.user || where.user.role === role) ? [session] : [],
    findUnique: async () => session,
    findFirst: async () => session,
    update: async ({ data }) => Object.assign(session, data),
    create: async ({ data }) => data,
  };
  prisma.user = {
    findUniqueOrThrow: async () => user,
    update: async ({ data }) => balances.push(data.playtimeSecs),
  };
  prisma.playtimeTransaction = { create: async ({ data }) => ledger.push(data.amountSeconds) };
  return { session, balances, ledger };
}

for (const role of ["ADMIN", "STAFF"]) {
  test(role + " stays signed in at zero balance until authentication expires", async () => {
    const { session } = setup(role, 0);
    await sweepExpiredSessions();
    assert.equal(await isSessionValid(session.id), true);
    session.expiresAt = new Date(0);
    assert.equal(await isSessionValid(session.id), false);
  });

  test(role + " logout and replacement login never bill the account", async () => {
    for (const reason of ["LOGGED_OUT", "SUPERSEDED_BY_NEW_LOGIN"]) {
      const { session, balances, ledger } = setup(role, 300);
      if (reason === "LOGGED_OUT") await endSession(session.id, reason);
      else await createSession(session.userId);
      assert.equal(session.endReason, reason);
      assert.equal(await isSessionValid(session.id), false);
      assert.deepEqual(balances, []);
      assert.deepEqual(ledger, []);
    }
  });
}

test("customer exhaustion ends play and bills only the available seconds", async () => {
  const { session, balances, ledger } = setup("USER", 30);
  await sweepExpiredSessions();
  assert.equal(session.endReason, "TIME_EXPIRED");
  assert.deepEqual(balances, [0]);
  assert.deepEqual(ledger, [-30]);
});
