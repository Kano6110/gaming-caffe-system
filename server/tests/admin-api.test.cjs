// Run from server/: node --require tsx/cjs --test tests/admin-api.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");

function substitute(path, exports) {
  require.cache[require.resolve(path)] = { loaded: true, exports };
}

test("admin client matches Express routes and request validation", async (t) => {
  const api = require("../../admin/src/utils/api.js");
  const user = { id: randomUUID(), username: "sample", role: "ADMIN" };
  const computer = { id: randomUUID(), name: "Station" };
  const session = { id: randomUUID(), userId: randomUUID() };
  const customer = { id: session.userId, username: "customer", role: "USER" };
  const actions = [];
  // Launcher endpoints are outside this test and must never reach their services.
  substitute("../src/middlware/agent.middleware.ts", {
    requireAgentSecret: (_req, res) => res.sendStatus(403),
  });
  const now = Date.now();
  t.mock.method(Date, "now", () => now);
  const active = {
    ...session, startedAt: new Date(now - 1800_000), expiresAt: new Date(now + 86400_000),
    user: { ...customer, playtimeSecs: 7200 },
  };
  const openSessions = [
    active,
    { ...active, id: randomUUID(), user: { ...user } },
    { ...active, id: randomUUID(), user: { ...user, role: "STAFF" } },
  ];
  const matchingSessions = ({ where }) => where.endedAt === null
    ? openSessions.filter(row => !where.user || row.user.role === where.user.role)
    : [session];
  substitute("../src/lib/prisma.ts", {
    prisma: {
      session: { findMany: matchingSessions, count: query => matchingSessions(query).length },
      user: { count: () => 3, aggregate: () => ({ _sum: { playtimeSecs: 7200 } }) },
      computer: { count: () => 1 },
    },
  });
  substitute("../src/utils/jwt.ts", {
    verifyAccessToken: () => ({ userId: user.id, role: user.role, sessionId: "dashboard" }),
  });
  substitute("../src/services/auth.service.ts", {
    login: async (username, password, computerId) => {
      assert.equal(username, user.username);
      assert.equal(computerId, undefined);
      return { user, accessToken: "simulated" };
    },
    registerUser: async (username, password, role) => ({ ...customer, username, role }),
  });
  substitute("../src/services/session.service.ts", {
    isSessionValid: async () => true,
    endSession: async (id, reason) => actions.push([id, reason]),
  });
  substitute("../src/services/computer.service.ts", {
    ...require("../src/services/computer.service.ts"),
    listComputers: async () => [computer],
    updateComputer: async (id, data) => ({ id, ...data }),
    deleteComputer: async (id) => actions.push(["delete", id]),
  });
  substitute("../src/services/ADService/admin.service.ts", {
    getDashboardSummary: require("../src/services/ADService/admin.service.ts").getDashboardSummary,
    endSession: async (id) => ({ id }),
  });
  substitute("../src/services/playtime.service.ts", {
    chargeUser: async (id, seconds, actor) => ({ user: { id }, transaction: { seconds, actor } }),
  });

  const server = require("../src/app.ts").default.listen(0, "127.0.0.1");
  t.after(() => { api.setToken(null); server.close(); });
  await once(server, "listening");
  const send = global.fetch;
  // Redirect all client requests to this isolated listener.
  t.mock.method(global, "fetch", (url, options) =>
    send(`http://127.0.0.1:${server.address().port}${new URL(url).pathname}`, options));

  const login = await api.login(user.username, "test-only");
  assert.deepEqual(login.user, user);
  api.setToken(login.accessToken);
  assert.deepEqual((await api.getComputers()).computers, [computer]);
  const changes = { name: "Desk", mode: "MAINTENANCE" };
  assert.deepEqual((await api.updateComputer(computer.id, changes)).computer, { id: computer.id, ...changes });
  assert.equal(await api.deleteComputer(computer.id), null);
  async function checkActivity(expectedIds) {
    const { sessions } = await api.getActiveSessions();
    assert.deepEqual(sessions.map(row => row.id), expectedIds);
    const response = await fetch("http://localhost/admin/dashboard", {
      headers: { Authorization: "Bearer simulated" },
    });
    assert.equal((await response.json()).summary.activeSessions, expectedIds.length);
    return sessions;
  }
  const [playing] = await checkActivity([session.id]);
  assert.equal(playing.remainingSeconds, 5400);
  assert.deepEqual(playing.user, { id: customer.id, username: customer.username });
  active.user.playtimeSecs += 3600;
  assert.equal((await api.getActiveSessions()).sessions[0].remainingSeconds, 9000);
  active.user.playtimeSecs = 100;
  assert.equal((await api.getActiveSessions()).sessions[0].remainingSeconds, 0);
  openSessions.shift();
  await checkActivity([]);
  assert.deepEqual((await api.getSessionHistory()).sessions, [session]);
  assert.equal((await api.endSession(session.id)).session.id, session.id);
  assert.deepEqual((await api.createCustomer(customer.username, "test-only")).user, customer);
  const charge = await api.chargeUser(customer.id, 2);
  assert.equal(charge.user.id, customer.id);
  assert.deepEqual(charge.transaction, { seconds: 7200, actor: user.id });

  user.role = "STAFF";
  assert.deepEqual((await api.getComputers()).computers, [computer]);
  await assert.rejects(api.updateComputer(computer.id, changes), /Insufficient permissions/);
  await assert.rejects(api.deleteComputer(computer.id), /Insufficient permissions/);
  await assert.rejects(api.endSession(session.id), /Insufficient permissions/);
  await api.logout();
  assert.deepEqual(actions, [["delete", computer.id], ["dashboard", "LOGGED_OUT"]]);
});
