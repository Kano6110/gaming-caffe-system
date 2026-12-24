// Run from server/: node --require tsx/cjs --test tests/session-roles.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");

// Substitute the database module before loading the services in this test process.
const prisma = {};
const db = require.resolve("../src/lib/prisma.ts");
require.cache[db] = { loaded: true, exports: { prisma } };
const { createSession, endSession, isSessionValid, getRemainingSeconds } = require("../src/services/session.service.ts");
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
  prisma.$queryRaw = async (sql, id) => {
    assert.match(sql.join("?"), /FROM users WHERE id = \? FOR NO KEY UPDATE/);
    assert.equal(id, user.id);
    return [{ id }];
  };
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
    update: async ({ data }) => {
      user.playtimeSecs -= data.playtimeSecs.decrement;
      balances.push(user.playtimeSecs);
    },
  };
  prisma.playtimeTransaction = { create: async ({ data }) => ledger.push(data.amountSeconds) };
  return { session, balances, ledger };
}

for (const [label, mode, age, occupied, statusCode] of [
  ["unknown", null, 0, false, 404],
  ["offline", "AVAILABLE", 61000, false, 409],
  ["missing heartbeat", "AVAILABLE", null, false, 409],
  ["maintenance", "MAINTENANCE", 0, false, 409],
  ["disabled", "DISABLED", 0, false, 409],
  ["occupied", "AVAILABLE", 0, true, 409],
]) {
  test(`rejects ${label} station before replacing or billing a session`, async () => {
    const { session, balances, ledger } = setup("USER", 300);
    prisma.$queryRaw = async () => mode
      ? [{ mode, lastHeartbeat: age === null ? null : new Date(Date.now() - age) }]
      : [];
    prisma.session.findFirst = async ({ where }) =>
      where.computerId ? (occupied ? { id: "other" } : null) : session;
    await assert.rejects(createSession(session.userId, "station"), {
      statusCode,
    });
    assert.equal(session.endedAt, null);
    assert.deepEqual(balances, []);
    assert.deepEqual(ledger, []);
  });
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

for (const action of ["sweep", "ADMIN_ENDED", "LOGGED_OUT", "replacement"]) {
  test("24-hour cutoff preserves unused credit during " + action, async t => {
    const now = Date.now();
    t.mock.method(Date, "now", () => now);
    const { session, balances, ledger } = setup("USER", 30 * 3600);
    session.startedAt = new Date(now - 25 * 3600000);
    session.expiresAt = new Date(now - 3600000);
    if (action === "sweep") await sweepExpiredSessions();
    else if (action === "replacement") await createSession(session.userId);
    else await endSession(session.id, action);
    await endSession(session.id, "ADMIN_ENDED");
    assert.equal(session.endReason, "TIME_EXPIRED");
    assert.equal(+session.endedAt, +session.expiresAt);
    assert.deepEqual(balances, [21600]);
    assert.deepEqual(ledger, [-86400]);
  });
}

test("customer termination cannot end staff sign-ins", async () => {
  const { session } = setup("STAFF", 0);
  prisma.session.findUnique = async ({ where, select }) => {
    assert.equal(select.token, undefined);
    return where.user?.role === "USER" ? null : session;
  };
  assert.equal(await endSession(session.id, "ADMIN_ENDED", true), null);
  assert.equal(session.endedAt, null);
  assert.equal(await getRemainingSeconds(session.id), null);
  await endSession(session.id, "LOGGED_OUT");
  assert.equal(session.endReason, "LOGGED_OUT");
});

test("session access and remaining time stop exactly at expiry", async t => {
  const { session } = setup("USER", 300);
  let now = +session.expiresAt - 1;
  t.mock.method(Date, "now", () => now);
  assert.equal(await isSessionValid(session.id), true);
  assert.ok(await getRemainingSeconds(session.id) > 0);
  now++;
  assert.equal(await isSessionValid(session.id), false);
  assert.equal(await getRemainingSeconds(session.id), null);
});

test("customer exhaustion ends play and bills only the available seconds", async () => {
  const { session, balances, ledger } = setup("USER", 30);
  await sweepExpiredSessions();
  assert.equal(session.endReason, "TIME_EXPIRED");
  assert.deepEqual(balances, [0]);
  assert.deepEqual(ledger, [-30]);
});

test("a second end request sees the first settlement after waiting for the account", async () => {
  const { session, balances, ledger } = setup("USER", 300);
  prisma.session.findUnique = async () => ({ ...session });
  prisma.$queryRaw = async (sql) => {
    assert.match(sql.join("?"), /FOR NO KEY UPDATE/);
    session.endedAt = new Date();
    session.endReason = "ADMIN_ENDED";
    return [{ id: session.userId }];
  };
  const ended = await endSession(session.id, "LOGGED_OUT");
  assert.equal(ended.endReason, "ADMIN_ENDED");
  assert.deepEqual(balances, []);
  assert.deepEqual(ledger, []);
});

test("logout retains a recharge committed while waiting for the account", async () => {
  const { session, balances, ledger } = setup("USER", 3600);
  prisma.$queryRaw = async () => {
    session.user.playtimeSecs += 1800;
    return [{ id: session.userId }];
  };
  await endSession(session.id, "LOGGED_OUT");
  assert.equal(ledger.length, 1);
  assert.ok(ledger[0] <= -60 && ledger[0] >= -62);
  assert.deepEqual(balances, [5400 + ledger[0]]);
});

test("sweep leaves a recharged session running after an outdated zero balance scan", async () => {
  const { session, balances, ledger } = setup("USER", 30);
  prisma.$queryRaw = async () => {
    session.user.playtimeSecs += 1800;
    return [{ id: session.userId }];
  };
  await sweepExpiredSessions();
  assert.equal(session.endedAt, null);
  assert.deepEqual(balances, []);
  assert.deepEqual(ledger, []);
});

test("replacement login settles an exhausted session without creating unpaid play", async () => {
  const { session, balances, ledger } = setup("USER", 30);
  prisma.$queryRaw = async ([sql]) => sql.includes("computers")
    ? [{ mode: "AVAILABLE", lastHeartbeat: new Date() }] : [{ id: session.userId }];
  prisma.session.findFirst = async ({ where }) => where.computerId ? null : session;
  await assert.rejects(createSession(session.userId, "station"), { statusCode: 402 });
  assert.ok(session.endedAt);
  assert.deepEqual(balances, [0]);
  assert.deepEqual(ledger, [-30]);
});
